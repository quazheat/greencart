<?php
namespace GreenCart\Models;

use PDO;

class Product
{
    public string $id;
    public string $name;
    public int $quantity;
    public float $price;
    public string $category;
    public ?string $created_at = null;
    public ?string $updated_at = null;

    protected PDO $pdo;

    public function __construct(PDO $pdo)
    {
        $this->pdo = $pdo;
    }

    public function findById(string $id): ?array
    {
        $stmt = $this->pdo->prepare('SELECT * FROM products WHERE id = :id LIMIT 1');
        $stmt->execute([':id'=>$id]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        return $row ?: null;
    }

    /**
     * @return array{items:array, total:int, totalQuantity:int, totalLowStock:int, page:int, pageSize:int}
     */
    public function findAll(int $page = 1, int $pageSize = 10, string $search = ''): array
    {
        $page = max(1, $page);
        $pageSize = max(1, min(100, $pageSize));
        $where = '1=1';
        $params = [];
        if ($search !== '') {
            $like = '%' . $search . '%';
            if (preg_match('/^\\d+$/', $search)) {
                $where .= ' AND (name LIKE :s_name OR quantity = :s_qty)';
                $params[':s_name'] = $like;
                $params[':s_qty'] = intval($search);
            } else {
                $where .= ' AND (name LIKE :s_name)';
                $params[':s_name'] = $like;
            }
        }

        $totalStmt = $this->pdo->prepare("SELECT COUNT(*) FROM products WHERE $where");
        foreach ($params as $k=>$v) $totalStmt->bindValue($k,$v, is_int($v) ? PDO::PARAM_INT : PDO::PARAM_STR);
        $totalStmt->execute();
        $total = (int)$totalStmt->fetchColumn();

        $aggSql = "SELECT COALESCE(SUM(quantity),0) AS totalQuantity, SUM(CASE WHEN quantity <= 5 THEN 1 ELSE 0 END) AS totalLowStock FROM products WHERE $where";
        $aggStmt = $this->pdo->prepare($aggSql);
        foreach ($params as $k=>$v) $aggStmt->bindValue($k,$v, is_int($v) ? PDO::PARAM_INT : PDO::PARAM_STR);
        $aggStmt->execute();
        $agg = $aggStmt->fetch(PDO::FETCH_ASSOC);

        $offset = ($page-1)*$pageSize;
        $stmt = $this->pdo->prepare("SELECT * FROM products WHERE $where ORDER BY created_at DESC LIMIT :l OFFSET :o");
        foreach ($params as $k=>$v) $stmt->bindValue($k,$v, is_int($v) ? PDO::PARAM_INT : PDO::PARAM_STR);
        $stmt->bindValue(':l', $pageSize, PDO::PARAM_INT);
        $stmt->bindValue(':o', $offset, PDO::PARAM_INT);
        $stmt->execute();
        $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);

        return [
            'items' => $rows,
            'total' => $total,
            'totalQuantity' => (int)($agg['totalQuantity'] ?? 0),
            'totalLowStock' => (int)($agg['totalLowStock'] ?? 0),
            'page' => $page,
            'pageSize' => $pageSize,
        ];
    }

    public function create(array $data): string
    {
        $id = $data['id'] ?? uuidv4();
        $stmt = $this->pdo->prepare('INSERT INTO products (id, name, quantity, price, category, created_at, updated_at) VALUES (:id, :name, :q, :p, :cat, NOW(), NOW())');
        $stmt->execute([
            ':id'=>$id,
            ':name'=>trim((string)$data['name']),
            ':q'=>intval($data['quantity'] ?? 0),
            ':p'=>number_format(floatval($data['price'] ?? 0.0), 2, '.', ''),
            ':cat'=>trim((string)($data['category'] ?? 'Autre'))
        ]);
        return $id;
    }

    public function update(array $data): bool
    {
        $stmt = $this->pdo->prepare('UPDATE products SET name = :name, quantity = :q, price = :p, category = :cat, updated_at = NOW() WHERE id = :id');
        $stmt->execute([
            ':name'=>trim((string)$data['name']),
            ':q'=>intval($data['quantity'] ?? 0),
            ':p'=>number_format(floatval($data['price'] ?? 0.0), 2, '.', ''),
            ':cat'=>trim((string)($data['category'] ?? 'Autre')),
            ':id'=>$data['id']
        ]);
        return ($stmt->rowCount() > 0);
    }

    public function delete(string $id): bool
    {
        $stmt = $this->pdo->prepare('DELETE FROM products WHERE id = :id');
        $stmt->execute([':id'=>$id]);
        return ($stmt->rowCount() > 0);
    }

    /**
     * Replace entire products table with provided array (transactional)
     * @param array $items
     * @return int count
     * @throws \Exception
     */
    public function replaceAll(array $items): int
    {
        $this->pdo->beginTransaction();
        try {
            $this->pdo->exec('DELETE FROM products');
            $stmt = $this->pdo->prepare('INSERT INTO products (id,name,quantity,price,category,created_at) VALUES (:id,:name,:q,:p,:cat, NOW())');
            foreach ($items as $i => $it) {
                $id = !empty($it['id']) ? (string)$it['id'] : bin2hex(random_bytes(16));
                $name = trim((string)($it['name'] ?? ''));
                $q = intval($it['quantity'] ?? 0);
                $p = number_format(floatval($it['price'] ?? 0.0), 2, '.', '');
                $cat = trim((string)($it['category'] ?? 'Autre'));
                if ($name === '' || $q < 0 || $p < 0) throw new \Exception("Invalid item at index $i");
                $stmt->execute([':id'=>$id,':name'=>$name,':q'=>$q,':p'=>$p,':cat'=>$cat]);
            }
            $this->pdo->commit();
            return count($items);
        } catch (\Exception $e) {
            $this->pdo->rollBack();
            throw $e;
        }
    }
}

