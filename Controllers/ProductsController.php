<?php
namespace GreenCart\Controllers;

use PDO;

require_once __DIR__ . '/BaseController.php';

class ProductsController extends BaseController
{
    public function handle(string $method): void
    {
        switch (strtoupper($method)) {
            case 'GET':
                $this->get();
                break;
            case 'POST':
                $this->create();
                break;
            case 'PUT':
                $this->update();
                break;
            case 'DELETE':
                $this->delete();
                break;
            default:
                $this->jsonResponse(['ok'=>false,'error'=>'Method not allowed'],405);
        }
    }

    protected function get(): void
    {
        $id = $_GET['id'] ?? null;
        if ($id) {
            $stmt = $this->pdo->prepare('SELECT * FROM products WHERE id = :id LIMIT 1');
            $stmt->execute([':id' => $id]);
            $row = $stmt->fetch(PDO::FETCH_ASSOC);
            $this->jsonResponse(['ok' => true, 'product' => $row]);
        }

        // listing / search / pagination
        $page = max(1, intval($_GET['page'] ?? 1));
        $pageSize = max(1, min(100, intval($_GET['pageSize'] ?? 10)));
        $search = trim((string)($_GET['search'] ?? ''));

        $params = [];
        $where = '1=1';

        if ($search !== '') {
            $like = '%' . $search . '%';
            if (preg_match('/^\d+$/', $search)) {
                $where .= ' AND (name LIKE :s_name OR quantity = :s_qty)';
                $params[':s_name'] = $like;
                $params[':s_qty'] = intval($search);
            } else {
                $where .= ' AND (name LIKE :s_name)';
                $params[':s_name'] = $like;
            }
        }

        // total
        $totalStmt = $this->pdo->prepare("SELECT COUNT(*) FROM products WHERE $where");
        foreach ($params as $k => $v) {
            $totalStmt->bindValue($k, $v, is_int($v) ? PDO::PARAM_INT : PDO::PARAM_STR);
        }
        $totalStmt->execute();
        $total = (int)$totalStmt->fetchColumn();

        // aggregates
        $aggSql = "SELECT COALESCE(SUM(quantity),0) AS totalQuantity,
                          SUM(CASE WHEN quantity <= 5 THEN 1 ELSE 0 END) AS totalLowStock
                   FROM products WHERE $where";
        $aggStmt = $this->pdo->prepare($aggSql);
        foreach ($params as $k => $v) {
            $aggStmt->bindValue($k, $v, is_int($v) ? PDO::PARAM_INT : PDO::PARAM_STR);
        }
        $aggStmt->execute();
        $agg = $aggStmt->fetch(PDO::FETCH_ASSOC);

        $offset = ($page - 1) * $pageSize;
        $stmt = $this->pdo->prepare("SELECT * FROM products WHERE $where ORDER BY created_at DESC LIMIT :l OFFSET :o");
        foreach ($params as $k => $v) {
            $stmt->bindValue($k, $v, is_int($v) ? PDO::PARAM_INT : PDO::PARAM_STR);
        }
        $stmt->bindValue(':l', $pageSize, PDO::PARAM_INT);
        $stmt->bindValue(':o', $offset, PDO::PARAM_INT);
        $stmt->execute();
        $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);

        $this->jsonResponse([
            'ok' => true,
            'items' => $rows,
            'total' => $total,
            'totalQuantity' => (int)($agg['totalQuantity'] ?? 0),
            'totalLowStock' => (int)($agg['totalLowStock'] ?? 0),
            'page' => $page,
            'pageSize' => $pageSize
        ]);
    }

    protected function create(): void
    {
        $this->requireAuth();
        $data = $this->getJsonInput();

        $name = trim((string)($data['name'] ?? ''));
        $quantity = intval($data['quantity'] ?? 0);
        $price = is_numeric($data['price'] ?? null) ? floatval($data['price']) : null;
        $category = trim((string)($data['category'] ?? 'Autre'));

        if ($name === '') $this->jsonResponse(['ok' => false, 'error' => 'Le nom du produit est requis'], 400);
        if ($quantity < 0) $this->jsonResponse(['ok' => false, 'error' => 'La quantité ne peut pas être négative'], 400);
        if ($price === null || $price < 0) $this->jsonResponse(['ok' => false, 'error' => 'Le prix est invalide'], 400);

        $id = function_exists('uuidv4') ? uuidv4() : bin2hex(random_bytes(16));
        $stmt = $this->pdo->prepare('INSERT INTO products (id, name, quantity, price, category, created_at, updated_at) VALUES (:id, :name, :q, :p, :cat, NOW(), NOW())');
        $stmt->execute([
            ':id' => $id,
            ':name' => $name,
            ':q' => $quantity,
            ':p' => number_format($price, 2, '.', ''),
            ':cat' => $category
        ]);

        // Логируем приход на склад
        if (function_exists('logStockChange')) {
            logStockChange($this->pdo, $id, $quantity, 'create', [
                'price' => $price,
                'category' => $category,
                'user' => ($_SESSION['user']['username'] ?? null)
            ]);
        }

        $this->jsonResponse(['ok' => true, 'id' => $id], 201);
    }

    protected function update(): void
    {
        $this->requireAuth();
        $data = $this->getJsonInput();
        $id = $data['id'] ?? '';
        if (!$id) $this->jsonResponse(['ok' => false, 'error' => 'Missing id'], 400);

        $name = trim((string)($data['name'] ?? ''));
        $quantity = intval($data['quantity'] ?? 0);
        $price = is_numeric($data['price'] ?? null) ? floatval($data['price']) : null;
        $category = trim((string)($data['category'] ?? 'Autre'));

        if ($name === '') $this->jsonResponse(['ok' => false, 'error' => 'Le nom du produit est requis'], 400);
        if ($quantity < 0) $this->jsonResponse(['ok' => false, 'error' => 'La quantité ne peut pas être négative'], 400);
        if ($price === null || $price < 0) $this->jsonResponse(['ok' => false, 'error' => 'Le prix est invalide'], 400);

        // Берём старую qty, чтобы посчитать дельту
        $oldStmt = $this->pdo->prepare('SELECT quantity, price, category FROM products WHERE id = :id');
        $oldStmt->execute([':id' => $id]);
        $old = $oldStmt->fetch(PDO::FETCH_ASSOC) ?: ['quantity' => 0, 'price' => null, 'category' => null];

        $stmt = $this->pdo->prepare('UPDATE products SET name = :name, quantity = :q, price = :p, category = :cat, updated_at = NOW() WHERE id = :id');
        $stmt->execute([
            ':name' => $name,
            ':q' => $quantity,
            ':p' => number_format($price, 2, '.', ''),
            ':cat' => $category,
            ':id' => $id
        ]);

        // Логируем изменение кол-ва, только если есть дельта
        $delta = intval($quantity) - intval($old['quantity'] ?? 0);
        if ($delta !== 0 && function_exists('logStockChange')) {
            logStockChange($this->pdo, $id, $delta, 'update', [
                'fromQty' => intval($old['quantity'] ?? 0),
                'toQty' => intval($quantity),
                'user' => ($_SESSION['user']['username'] ?? null)
            ]);
        }

        $this->jsonResponse(['ok' => true]);
    }

    protected function delete(): void
    {
        $this->requireAuth();
        $id = $_GET['id'] ?? null;
        if (!$id) {
            $data = $this->getJsonInput();
            $id = $data['id'] ?? null;
        }
        if (!$id) $this->jsonResponse(['ok' => false, 'error' => 'Missing id'], 400);

        // До удаления забираем qty чтобы зафиксировать списание
        $oldStmt = $this->pdo->prepare('SELECT quantity FROM products WHERE id = :id');
        $oldStmt->execute([':id' => $id]);
        $oldQty = intval($oldStmt->fetchColumn() ?: 0);

        $stmt = $this->pdo->prepare('DELETE FROM products WHERE id = :id');
        $stmt->execute([':id' => $id]);

        if ($oldQty !== 0 && function_exists('logStockChange')) {
            // Списание всего остатка
            logStockChange($this->pdo, $id, -$oldQty, 'delete', [
                'user' => ($_SESSION['user']['username'] ?? null)
            ]);
        }

        $this->jsonResponse(['ok' => true]);
    }
}
