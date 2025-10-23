<?php
namespace GreenCart\Services;

use GreenCart\Models\User;
use PDO;

class AuthService
{
    protected User $userModel;

    public function __construct(PDO $pdo)
    {
        $this->userModel = new User($pdo);
    }

    public function login(string $username, string $password): array
    {
        $u = $this->userModel->findByUsername($username);
        if (!$u || $u['status'] !== 'active' || !password_verify($password, $u['password_hash'])) {
            throw new \RuntimeException('Invalid credentials');
        }
        $_SESSION['user'] = ['id'=>$u['id'], 'username'=>$u['username'], 'role'=>$u['role']];
        return $_SESSION['user'];
    }

    public function logout(): void
    {
        session_unset();
        session_destroy();
    }

    public function currentUser(): ?array
    {
        return $_SESSION['user'] ?? null;
    }
}

