<?php
declare(strict_types=1);

session_start();

// Database settings 
if (!defined('DB_HOST')) {
    define('DB_HOST', '127.0.0.1');
}
if (!defined('DB_NAME')) {
    define('DB_NAME', 'greencart');
}
if (!defined('DB_USER')) {
    define('DB_USER', 'greencart_user');
}
if (!defined('DB_PASS')) {
    define('DB_PASS', 'admin123');
}
if (!defined('DB_CHARSET')) {
    define('DB_CHARSET', 'utf8mb4');
}

function getPDO(): PDO
{
    static $pdo = null;
    if ($pdo) return $pdo;
    $dsn = sprintf('mysql:host=%s;dbname=%s;charset=%s', DB_HOST, DB_NAME, DB_CHARSET);
    $opts = [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ];
    $pdo = new PDO($dsn, DB_USER, DB_PASS, $opts);
    return $pdo;
}

function jsonResponse($data, int $status = 200): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

/**
 * fallback
 * @return array
 */
function getJsonInput(): array
{
    $body = file_get_contents('php://input');
    if ($body !== false && trim($body) !== '') {
        $data = json_decode($body, true);
        if (json_last_error() === JSON_ERROR_NONE && is_array($data)) return $data;
        return [];
    }
    if (!empty($_POST)) return $_POST;
    return [];
}

function uuidv4(): string
{
    $data = random_bytes(16);
    $data[6] = chr((ord($data[6]) & 0x0f) | 0x40);
    $data[8] = chr((ord($data[8]) & 0x3f) | 0x80);
    return vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex($data), 4));
}

function requireAuth(): ?array
{
    if (empty($_SESSION['user'] ?? null)) {
        jsonResponse(['ok' => false, 'error' => 'Unauthorized'], 401);
    }
    return $_SESSION['user'];
}

// simple isAdmin helper
function isAdmin(): bool {
    return !empty($_SESSION['user']) && (($_SESSION['user']['role'] ?? '') === 'admin');
}

function logStockChange(PDO $pdo, string $productId, int $delta, string $reason = 'update', array $meta = []): void {
    $stmt = $pdo->prepare('INSERT INTO stock_logs (id, product_id, delta_qty, reason, meta_json, created_at)
                           VALUES (UNHEX(REPLACE(:id,"-","")), :pid, :d, :r, :meta, NOW())');
    $stmt->execute([
        ':id'   => uuidv4(),
        ':pid'  => $productId,
        ':d'    => $delta,
        ':r'    => $reason,
        ':meta' => json_encode($meta, JSON_UNESCAPED_UNICODE),
    ]);
}