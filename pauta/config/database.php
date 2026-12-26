<?php

// Os valores chegam pelo Compose, em "environment".
return [
    'default' => 'mongodb',

    'connections' => [
        'mongodb' => [
            'driver' => 'mongodb',
            'host' => env('DB_HOST', 'localhost'),
            'port' => env('DB_PORT', 27017),
            'database' => env('DB_DATABASE', 'pauta'),
            'username' => env('DB_USERNAME', 'admin'),
            'password' => env('DB_PASSWORD'),
            'options' => ['authSource' => 'admin'],
        ],
    ],
];
