<?php

namespace App\GraphQL;

use GraphQL\Error\Error;

class GraphQLApiException extends Error
{
    public function __construct(string $message, string $code)
    {
        parent::__construct($message, extensions: ['code' => $code]);
    }
}
