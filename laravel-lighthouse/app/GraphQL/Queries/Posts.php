<?php

declare(strict_types=1);

namespace App\GraphQL\Queries;

use App\GraphQL\GraphQLApiException;
use App\Models\Post;
use Nuwave\Lighthouse\Execution\ResolveInfo;
use Nuwave\Lighthouse\Support\Contracts\GraphQLContext;

final readonly class Posts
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
        $page = $args['page'] ?? 1;
        $limit = $args['limit'] ?? 5;

        if ($page < 1) {
            throw new GraphQLApiException(
                'La page doit être supérieure ou égale à 1.',
                'BAD_USER_INPUT'
            );
        }

        if ($limit < 1 || $limit > 50) {
            throw new GraphQLApiException(
                'La limite doit être comprise entre 1 et 50.',
                'BAD_USER_INPUT'
            );
        }

        return Post::query()
            ->with(['author', 'comments.author'])
            ->orderByDesc('created_at')
            ->skip(($page - 1) * $limit)
            ->take($limit)
            ->get();
    }
}
