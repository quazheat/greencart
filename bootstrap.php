<?php
// Project bootstrap (include from public entrypoints)
// sets up autoloading and prepares $pdo

require_once __DIR__ . '/api/config.php';

// PSR-4-ish autoloader for GreenCart namespace
spl_autoload_register(function ($class) {
    $prefix = 'GreenCart\\';
    $baseDir = __DIR__ . '/';
    if (strpos($class, $prefix) !== 0) return;
    $relative = substr($class, strlen($prefix));
    $path = $baseDir . str_replace('\\', '/', $relative) . '.php';
    if (file_exists($path)) require_once $path;
});

// create a PDO instance for convenience for scripts that include bootstrap
$pdo = getPDO();

