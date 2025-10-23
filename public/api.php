<?php
require_once __DIR__ . '/../bootstrap.php';

use GreenCart\Controllers\AuthController;
use GreenCart\Controllers\ProductsController;
use GreenCart\Controllers\UsersController;
use GreenCart\Controllers\ExportController;
use GreenCart\Controllers\ImportController;
use GreenCart\Controllers\AnalyticsController;

$uri = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
$uri = str_replace(['/greencart/public', '/public'], '', $uri);
$method = $_SERVER['REQUEST_METHOD'];

// normalize uri: remove trailing slash
$uri = rtrim($uri, '/');

$prefix = '/api';
if (strpos($uri, $prefix) === 0) {
    $uri = substr($uri, strlen($prefix));
}

// route table 
$routes = [
    // Auth
    '#^/auth(?:\\.php)?$#' => function() use ($method, $pdo) { (new AuthController($pdo))->handle($method); },

    // Products
    '#^/products(?:\\.php)?$#' => function() use ($method, $pdo) { (new ProductsController($pdo))->handle($method); },

    // Users
    '#^/users(?:\\.php)?$#' => function() use ($method, $pdo) { (new UsersController($pdo))->handle($method); },

    // Export CSV
    '#^/export_csv(?:\\.php)?$#' => function() use ($method, $pdo) { (new ExportController($pdo))->csvExport(); },

    // Import JSON
    '#^/import_json(?:\\.php)?$#' => function() use ($method, $pdo) { (new ImportController($pdo))->importJson(); },
    '#^/analytics(?:\.php)?$#' => function() use ($method, $pdo) {
      (new AnalyticsController($pdo))->handle($method);
  },
];

$found = false;
foreach ($routes as $pattern => $callable) {
    if (preg_match($pattern, $uri)) {
        $found = true;
        $callable();
        break;
    }
}

if (!$found) {
    http_response_code(404);
    header('Content-Type: application/json');
    echo json_encode(['ok'=>false,'error'=>'Not found']);
    exit;
}