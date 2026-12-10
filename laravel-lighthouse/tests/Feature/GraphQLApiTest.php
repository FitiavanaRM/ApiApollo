<?php

namespace Tests\Feature;

use App\Models\Comment;
use App\Models\Post;
use App\Models\User;
use App\Services\JwtTokenService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

class GraphQLApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_registration_login_and_protected_post_creation(): void
    {
        $this->postJson('/graphql', [
            'query' => 'mutation Register($input: RegisterInput!) {
                register(input: $input) { user { username } }
            }',
            'variables' => [
                'input' => [
                    'username' => 'alice',
                    'email' => 'alice@example.com',
                    'password' => 'motdepasse123',
                ],
            ],
        ])
            ->assertOk()
            ->assertJsonPath('data.register.user.username', 'alice');

        $login = $this->postJson('/graphql', [
            'query' => 'mutation Login($email: String!, $password: String!) {
                login(email: $email, password: $password) { token }
            }',
            'variables' => [
                'email' => 'alice@example.com',
                'password' => 'motdepasse123',
            ],
        ])->assertOk();

        $token = $login->json('data.login.token');
        $this->assertIsString($token);
        $this->assertNotEmpty($token);

        $mutation = 'mutation CreatePost($input: CreatePostInput!) {
            createPost(input: $input) { title author { username } }
        }';
        $variables = [
            'input' => [
                'title' => 'Mon article',
                'content' => 'Contenu de test',
            ],
        ];

        $this->postJson('/graphql', [
            'query' => $mutation,
            'variables' => $variables,
        ])->assertJsonPath('errors.0.extensions.code', 'UNAUTHENTICATED');

        $this->withToken($token)->postJson('/graphql', [
            'query' => $mutation,
            'variables' => $variables,
        ])
            ->assertOk()
            ->assertJsonPath('data.createPost.title', 'Mon article')
            ->assertJsonPath('data.createPost.author.username', 'alice');
    }

    public function test_posts_are_paginated_and_return_their_authors(): void
    {
        $author = User::create([
            'username' => 'writer',
            'email' => 'writer@example.com',
            'password' => 'password123',
        ]);
        $commenter = User::create([
            'username' => 'reader',
            'email' => 'reader@example.com',
            'password' => 'password123',
        ]);

        $olderPost = Post::create([
            'title' => 'Article ancien',
            'content' => 'Ancien contenu',
            'author_id' => $author->id,
        ]);
        $olderPost->forceFill([
            'created_at' => now()->subDay(),
            'updated_at' => now()->subDay(),
        ])->save();

        $newerPost = Post::create([
            'title' => 'Article récent',
            'content' => 'Contenu récent',
            'author_id' => $author->id,
        ]);
        Comment::create([
            'content' => 'Commentaire de test',
            'author_id' => $commenter->id,
            'post_id' => $newerPost->id,
        ]);

        $query = 'query Posts($page: Int!, $limit: Int!) {
            posts(page: $page, limit: $limit) {
                title
                author { username }
                comments { content author { username } }
            }
        }';

        $this->postJson('/graphql', [
            'query' => $query,
            'variables' => ['page' => 1, 'limit' => 1],
        ])
            ->assertOk()
            ->assertJsonPath('data.posts.0.title', 'Article récent')
            ->assertJsonPath('data.posts.0.author.username', 'writer')
            ->assertJsonPath('data.posts.0.comments.0.author.username', 'reader');

        $this->postJson('/graphql', [
            'query' => $query,
            'variables' => ['page' => 2, 'limit' => 1],
        ])->assertJsonPath('data.posts.0.title', 'Article ancien');
    }

    public function test_posts_reject_invalid_pagination_values(): void
    {
        $query = 'query Posts($page: Int!, $limit: Int!) {
            posts(page: $page, limit: $limit) { id }
        }';

        $this->postJson('/graphql', [
            'query' => $query,
            'variables' => ['page' => 0, 'limit' => 5],
        ])->assertJsonPath('errors.0.extensions.code', 'BAD_USER_INPUT');

        $this->postJson('/graphql', [
            'query' => $query,
            'variables' => ['page' => 1, 'limit' => 51],
        ])->assertJsonPath('errors.0.extensions.code', 'BAD_USER_INPUT');
    }

    public function test_only_the_post_owner_can_update_or_delete_a_post(): void
    {
        $owner = User::create([
            'username' => 'owner',
            'email' => 'owner@example.com',
            'password' => 'password123',
        ]);
        $otherUser = User::create([
            'username' => 'other',
            'email' => 'other@example.com',
            'password' => 'password123',
        ]);
        $post = Post::create([
            'title' => 'Article privé',
            'content' => 'Contenu',
            'author_id' => $owner->id,
        ]);
        $comment = Comment::create([
            'content' => 'Commentaire lié',
            'author_id' => $otherUser->id,
            'post_id' => $post->id,
        ]);
        $tokens = app(JwtTokenService::class);
        $ownerToken = $tokens->issue($owner);
        $otherToken = $tokens->issue($otherUser);

        $updateMutation = 'mutation UpdatePost($id: ID!, $input: UpdatePostInput!) {
            updatePost(id: $id, input: $input) { title }
        }';
        $variables = [
            'id' => (string) $post->id,
            'input' => ['title' => 'Titre modifié'],
        ];

        $this->postGraphQLWithToken($otherToken, [
            'query' => $updateMutation,
            'variables' => $variables,
        ])->assertJsonPath('errors.0.extensions.code', 'FORBIDDEN');

        $this->postGraphQLWithToken($ownerToken, [
            'query' => $updateMutation,
            'variables' => $variables,
        ])->assertJsonPath('data.updatePost.title', 'Titre modifié');

        $deleteMutation = 'mutation DeletePost($id: ID!) {
            deletePost(id: $id)
        }';
        $deleteVariables = ['id' => (string) $post->id];

        $this->postGraphQLWithToken($otherToken, [
            'query' => $deleteMutation,
            'variables' => $deleteVariables,
        ])->assertJsonPath('errors.0.extensions.code', 'FORBIDDEN');

        $this->postGraphQLWithToken($ownerToken, [
            'query' => $deleteMutation,
            'variables' => $deleteVariables,
        ])->assertJsonPath('data.deletePost', true);

        $this->assertDatabaseMissing('posts', ['id' => $post->id]);
        $this->assertDatabaseMissing('comments', ['id' => $comment->id]);
    }

    private function postGraphQLWithToken(string $token, array $payload): TestResponse
    {
        Auth::forgetGuards();

        return $this->withToken($token)->postJson('/graphql', $payload);
    }
}
