<?php
namespace GreenCart\Models;

use PDO;

class User
{
    protected PDO $pdo;

    public function __construct(PDO $pdo)
    {
        $this->pdo = $pdo;
    }

    public function findByUsername(string $username): ?array
    {
        $stmt = $this->pdo->prepare('SELECT id, username, password_hash, role, status FROM users WHERE username = :u LIMIT 1');
        $stmt->execute([':u'=>$username]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        return $row ?: null;
    }

    public function create(string $username, string $password, string $role = 'user'): string
    {
        $stmt = $this->pdo->prepare('SELECT COUNT(*) FROM users WHERE username = :u');
        $stmt->execute([':u'=>$username]);
        if ($stmt->fetchColumn() > 0) throw new \RuntimeException('Username taken');
        $id = bin2hex(random_bytes(16));
        $hash = password_hash($password, PASSWORD_DEFAULT);
        $stmt = $this->pdo->prepare('INSERT INTO users (id,username,password_hash,role,status) VALUES (:id,:u,:h,:r,"active")');
        $stmt->execute([':id'=>$id,':u'=>$username,':h'=>$hash,':r'=>$role]);
        return $id;
    }

    public function delete(string $id): bool
    {
        $stmt = $this->pdo->prepare('DELETE FROM users WHERE id = :id');
        $stmt->execute([':id'=>$id]);
        return ($stmt->rowCount() > 0);
    }

    public function listAll(): array
    {
        $stmt = $this->pdo->query('SELECT id, username, role, status, created_at FROM users ORDER BY created_at DESC');
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }
}

