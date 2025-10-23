<?php
namespace GreenCart\Middleware;

class AuthMiddleware
{
    public static function requireAuth(): void
    {
        if (empty($_SESSION['user'] ?? null)) {
            header('Content-Type: application/json; charset=utf-8');
            http_response_code(401);
            echo json_encode(['ok'=>false,'error'=>'Unauthorized']);
            exit;
        }
    }

    public static function requireAdmin(): void
    {
        self::requireAuth();
        if (($_SESSION['user']['role'] ?? '') !== 'admin') {
            header('Content-Type: application/json; charset=utf-8');
            http_response_code(403);
            echo json_encode(['ok'=>false,'error'=>'Access denied']);
            exit;
        }
    }
}
