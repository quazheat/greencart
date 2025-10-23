<?php
namespace GreenCart\Controllers;

require_once __DIR__ . '/BaseController.php';

use Exception;

class ImportController extends BaseController
{
    public function importJson(): void
    {
        if (!$this->isAdmin()) $this->jsonResponse(['ok'=>false,'error'=>'Access denied'],403);

        $data = null;
        if (!empty($_FILES['file']['tmp_name'])) {
            $content = file_get_contents($_FILES['file']['tmp_name']);
            $data = json_decode($content, true);
        } else {
            $content = file_get_contents('php://input');
            $data = json_decode($content, true);
        }

        if (!is_array($data)) $this->jsonResponse(['ok'=>false,'error'=>'Invalid JSON (array expected)'],400);

        $this->pdo->beginTransaction();
        try {
            $this->pdo->exec('DELETE FROM products');
            $stmt = $this->pdo->prepare('INSERT INTO products (id,name,quantity,price,category,created_at) VALUES (:id,:name,:q,:p,:cat, NOW())');
            foreach ($data as $i => $item) {
                $id = !empty($item['id']) ? (string)$item['id'] : bin2hex(random_bytes(16));
                $name = trim((string)($item['name'] ?? ''));
                $q = intval($item['quantity'] ?? 0);
                $p = number_format(floatval($item['price'] ?? 0.0), 2, '.', '');
                $cat = trim((string)($item['category'] ?? 'Autre'));
                if ($name === '' || $q < 0 || $p < 0) throw new Exception("Invalid item at index $i");
                $stmt->execute([':id'=>$id,':name'=>$name,':q'=>$q,':p'=>$p,':cat'=>$cat]);
            }
            $this->pdo->commit();
            $this->jsonResponse(['ok'=>true,'count'=>count($data)]);
        } catch (Exception $e) {
            $this->pdo->rollBack();
            $this->jsonResponse(['ok'=>false,'error'=>$e->getMessage()],500);
        }
    }
}

