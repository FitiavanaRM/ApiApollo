<?php

declare(strict_types=1);

namespace App\GraphQL\Mutations;

use App\GraphQL\GraphQLApiException;
use App\Models\Post;
use App\Models\User;
use Illuminate\Support\Facades\Validator;
use Nuwave\Lighthouse\Execution\ResolveInfo;
use Nuwave\Lighthouse\Support\Contracts\GraphQLContext;

final readonly class CreatePost
{
    /**
     * Return a value for the field.
     *
     * @param  null  $root  Always null, since this field has no parent.
     * @param  array{}  $args  The field arguments passed by the client.
     * @param  GraphQLContext  $context  Shared between all fields.
     * @param  \GraphQL\Type\Definition\ResolveInfo  $resolveInfo  Metadata for advanced query resolution.
     * @return mixed The result of resolving the field, matching what was promised in the schema
     */
    public function __invoke(null $root, array $args, GraphQLContext $context, ResolveInfo $resolveInfo): mixed
    {
        $user = $context->user();
        if (! $user instanceof User) {
            throw new GraphQLApiException('Vous devez être connecté.', 'UNAUTHENTICATED');
        }

        $input = Validator::make($args['input'], [
            'title' => ['required', 'string', 'max:255'],
            'content' => ['required', 'string'],
        ])->validate();

        return Post::create([
            ...$input,
            'author_id' => $user->getKey(),
        ]);
    }
}
