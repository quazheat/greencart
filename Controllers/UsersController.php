<?php
namespace GreenCart\Controllers;

use PDO;

require_once __DIR__ . '/BaseController.php';

class UsersController extends BaseController
{
    public function handle(string $method): void
    {
        switch (strtoupper($method)) {
            case 'GET':
                $this->list();
                break;
            case 'POST':
                $this->create();
                break;
            case 'DELETE':
                $this->delete();
                break;
            default:
                $this->jsonResponse(['ok'=>false,'error'=>'Method not allowed'],405);
        }
    }

    protected function list(): void
    {
        if (!$this->isAdmin()) $this->jsonResponse(['ok'=>false,'error'=>'Access denied'],403);
        $stmt = $this->pdo->query('SELECT id, username, role, status, created_at FROM users ORDER BY created_at DESC');
        $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);
        $this->jsonResponse(['ok'=>true,'users'=>$rows]);
    }

    protected function create(): void
    {
        if (!$this->isAdmin()) $this->jsonResponse(['ok'=>false,'error'=>'Access denied'],403);
        $data = $this->getJsonInput();
        $username = trim((string)($data['username'] ?? ''));
        $password = (string)($data['password'] ?? '');
        $role = in_array($data['role'] ?? 'user', ['user','admin']) ? $data['role'] : 'user';
        if (!$username || !$password) $this->jsonResponse(['ok'=>false,'error'=>'Missing fields'],400);

        $stmt = $this->pdo->prepare('SELECT COUNT(*) FROM users WHERE username = :u');
        $stmt->execute([':u'=>$username]);
        if ($stmt->fetchColumn() > 0) $this->jsonResponse(['ok'=>false,'error'=>'Username taken'],409);

        $id = bin2hex(random_bytes(16));
        $hash = password_hash($password, PASSWORD_DEFAULT);
        $stmt = $this->pdo->prepare('INSERT INTO users (id,username,password_hash,role,status) VALUES (:id,:u,:h,:r,"active")');
        $stmt->execute([':id'=>$id,':u'=>$username,':h'=>$hash,':r'=>$role]);
        $this->jsonResponse(['ok'=>true,'id'=>$id],201);
    }

    protected function delete(): void
    {
        if (!$this->isAdmin()) $this->jsonResponse(['ok'=>false,'error'=>'Access denied'],403);
        $id = $_GET['id'] ?? null;
        if (!$id) {
            $data = $this->getJsonInput();
            $id = $data['id'] ?? null;
        }
        if (!$id) $this->jsonResponse(['ok'=>false,'error'=>'Missing id'],400);
        if (!empty($_SESSION['user']) && $_SESSION['user']['id'] === $id) $this->jsonResponse(['ok'=>false,'error'=>"Can't delete yourself"],400);
        $stmt = $this->pdo->prepare('DELETE FROM users WHERE id = :id');
        $stmt->execute([':id'=>$id]);
        $this->jsonResponse(['ok'=>true]);
    }
}

