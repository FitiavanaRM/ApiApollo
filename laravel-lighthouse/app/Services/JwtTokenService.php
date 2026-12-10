<?php

namespace App\Services;

use App\Models\User;
use DomainException;
use Firebase\JWT\JWT;
use Firebase\JWT\Key;
use InvalidArgumentException;
use UnexpectedValueException;

class JwtTokenService
{
    public function issue(User $user): string
    {
        $now = time();

        return JWT::encode([
            'sub' => (string) $user->getKey(),
            'iat' => $now,
            'exp' => $now + 86400,
        ], (string) config('app.key'), 'HS256');
    }

    public function userFromToken(?string $token): ?User
    {
        if (! $token) {
            return null;
        }

        try {
            $payload = JWT::decode($token, new Key((string) config('app.key'), 'HS256'));
        } catch (DomainException|InvalidArgumentException|UnexpectedValueException) {
            return null;
        }

        if (! isset($payload->sub) || ! ctype_digit((string) $payload->sub)) {
            return null;
        }

        return User::find($payload->sub);
    }
}
