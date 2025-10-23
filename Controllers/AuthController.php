<?php
namespace GreenCart\Controllers;

use PDO;

require_once __DIR__ . '/BaseController.php';

class AuthController extends BaseController
{
    public function handle(string $method): void
    {
        switch (strtoupper($method)) {
            case 'POST':
                $this->login();
                break;
            case 'DELETE':
                $this->logout();
                break;
            case 'GET':
                $this->whoami();
                break;
            default:
                $this->jsonResponse(['ok'=>false,'error'=>'Method not allowed'],405);
        }
    }

    protected function login(): void
    {
        $input = $this->getJsonInput();
        $username = trim((string)($input['username'] ?? ''));
        $password = (string)($input['password'] ?? '');
        if ($username === '' || $password === '') $this->jsonResponse(['ok'=>false,'error'=>'Missing credentials'],400);

        $stmt = $this->pdo->prepare('SELECT id, username, password_hash, role, status FROM users WHERE username = :u LIMIT 1');
        $stmt->execute([':u'=>$username]);
        $user = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$user || $user['status'] !== 'active' || !password_verify($password, $user['password_hash'])) {
            $this->jsonResponse(['ok'=>false,'error'=>'Identifiants incorrects'], 401);
        }

        // set session
        $_SESSION['user'] = ['id'=>$user['id'], 'username'=>$user['username'], 'role'=>$user['role']];
        $this->jsonResponse(['ok'=>true,'user'=>$_SESSION['user']]);
    }

    protected function logout(): void
    {
        session_unset();
        session_destroy();
        $this->jsonResponse(['ok'=>true,'message'=>'Logged out']);
    }

    protected function whoami(): void
    {
        if (!empty($_SESSION['user'])) $this->jsonResponse(['ok'=>true,'user'=>$_SESSION['user']]);
        $this->jsonResponse(['ok'=>false,'user'=>null], 200);
    }
}


