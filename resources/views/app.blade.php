<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">

        <title inertia>{{ config('app.name', 'Laravel') }}</title>

        <link rel="preconnect" href="https://fonts.bunny.net">
        <link href="https://fonts.bunny.net/css?family=instrument-sans:400,500,600" rel="stylesheet" />

        @routes
        @viteReactRefresh
        @php
            $component = $page['component'];
            $componentPath = str_contains($component, '::')
                ? (function ($c) {
                    [$module, $path] = explode('::', $c, 2);
                    return "Modules/{$module}/resources/js/pages/{$path}.tsx";
                })($component)
                : "resources/js/pages/{$component}.tsx";
        @endphp
        @vite(['resources/js/app.tsx', $componentPath])
        @inertiaHead
    </head>
    <body class="font-sans antialiased">
        @inertia
    </body>
</html>
