<?php

declare(strict_types=1);

namespace App\GraphQL\Mutations;

use App\GraphQL\GraphQLApiException;
use App\Models\User;
use App\Services\JwtTokenService;
use Illuminate\Support\Facades\Hash;
use Nuwave\Lighthouse\Execution\ResolveInfo;
use Nuwave\Lighthouse\Support\Contracts\GraphQLContext;

final readonly class Login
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
        $email = strtolower(trim($args['email']));
        $user = User::query()->where('email', $email)->first();

        if (! $user || ! Hash::check($args['password'], $user->password)) {
            throw new GraphQLApiException(
                'Email ou mot de passe incorrect.',
                'UNAUTHENTICATED'
            );
        }

        return [
            'token' => app(JwtTokenService::class)->issue($user),
            'user' => $user,
        ];
    }
}
