<?php
namespace GreenCart\Controllers;

require_once __DIR__ . '/../api/config.php'; 

use PDO;

abstract class BaseController
{
    protected PDO $pdo;

    public function __construct(PDO $pdo = null)
    {
        $this->pdo = $pdo ?? getPDO();
    }

    protected function jsonResponse($data, int $status = 200): void
    {
        if (function_exists('jsonResponse')) {
            jsonResponse($data, $status);
        }
        http_response_code($status);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode($data, JSON_UNESCAPED_UNICODE);
        exit;
    }

    protected function getJsonInput(): array
    {
        if (function_exists('getJsonInput')) return getJsonInput();
        $body = file_get_contents('php://input');
        if ($body !== false && trim($body) !== '') {
            $data = json_decode($body, true);
            if (json_last_error() === JSON_ERROR_NONE && is_array($data)) return $data;
            return [];
        }
        if (!empty($_POST)) return $_POST;
        return [];
    }

    protected function requireAuth(): void
    {
        if (empty($_SESSION['user'] ?? null)) {
            $this->jsonResponse(['ok' => false, 'error' => 'Unauthorized'], 401);
        }
    }

    protected function isAdmin(): bool
    {
        return !empty($_SESSION['user']) && (($_SESSION['user']['role'] ?? '') === 'admin');
    }
}


