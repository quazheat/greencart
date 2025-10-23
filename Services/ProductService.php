<?php
namespace GreenCart\Services;

use GreenCart\Models\Product;
use PDO;

class ProductService
{
    protected Product $m;

    public function __construct(PDO $pdo)
    {
        $this->m = new Product($pdo);
    }

    public function get(string $id): ?array { return $this->m->findById($id); }
    public function list(int $page=1,int $pageSize=10,string $search=''): array { return $this->m->findAll($page,$pageSize,$search); }
    public function create(array $data): string { return $this->m->create($data); }
    public function update(array $data): bool { return $this->m->update($data); }
    public function delete(string $id): bool { return $this->m->delete($id); }
    public function replaceAll(array $items): int { return $this->m->replaceAll($items); }
}



