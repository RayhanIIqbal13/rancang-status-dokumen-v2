<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">

        <title inertia>{{ config('app.name', 'Laravel') }}</title>
        <script>
            (function() {
                try {
                    var appearance = localStorage.getItem('appearance');
                    if (!appearance) {
                        var prefs = localStorage.getItem('dashboard_preferences');
                        if (prefs) {
                            var parsed = JSON.parse(prefs);
                            appearance = parsed.themeMode;
                        }
                    }
                    var isDark = appearance === 'dark' || (
                        (!appearance || appearance === 'system') &&
                        window.matchMedia('(prefers-color-scheme: dark)').matches
                    );
                    if (isDark) {
                        document.documentElement.classList.add('dark');
                    } else {
                        document.documentElement.classList.remove('dark');
                    }
                } catch (e) {}
            })();
        </script>
        <link rel="icon" type="image/svg+xml" href="/favicon.svg?v=7">
        <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png?v=7">
        <link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png?v=7">
        <link rel="shortcut icon" href="/favicon.ico?v=7">
        <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png?v=7">

        <link rel="preconnect" href="https://fonts.googleapis.com">
        <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
        <link href="https://fonts.googleapis.com/css2?family=Geist+Mono:wght@100..900&family=Geist:wght@100..900&family=Inter:wght@300;400;500;600;700&family=Outfit:wght@300;400;500;600;700&family=Roboto:wght@300;400;500;700&display=swap" rel="stylesheet">

        @routes
        @viteReactRefresh
        @vite(['resources/js/app.tsx', "resources/js/pages/{$page['component']}.tsx"])
        @inertiaHead
    </head>
    <body class="font-sans antialiased">
        @inertia
    </body>
</html>
