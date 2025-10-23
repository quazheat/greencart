<?php
namespace GreenCart\Controllers;

require_once __DIR__ . '/BaseController.php';

use PDO;

class ExportController extends BaseController
{
    public function csvExport(): void
    {
        $this->requireAuth();
        $stmt = $this->pdo->query('SELECT id,name,quantity,price,category FROM products ORDER BY created_at DESC');
        $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);

        header('Content-Type: text/csv; charset=utf-8');
        header('Content-Disposition: attachment; filename="greencart_products_'.date('Ymd_His').'.csv"');
        $output = fopen('php://output', 'w');
        // BOM for Excel
        fwrite($output, "\xEF\xBB\xBF");
        fputcsv($output, ['id','name','quantity','price','category'], ';');
        foreach ($rows as $r) {
            fputcsv($output, [$r['id'],$r['name'],$r['quantity'],$r['price'],$r['category']], ';');
        }
        fclose($output);
        exit;
    }
    public function exportAnalyticsOverview(): void {
    $this->requireAuth();
    $_GET['kpi'] = 'overview';
    (new \GreenCart\Controllers\AnalyticsController($this->pdo))->handle('GET');
}

}

