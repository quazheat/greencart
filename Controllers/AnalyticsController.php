<?php
namespace GreenCart\Controllers;

use PDO;

require_once __DIR__ . '/BaseController.php';

class AnalyticsController extends BaseController
{
    public function handle(string $method): void
    {
        if (strtoupper($method) !== 'GET') {
            $this->jsonResponse(['ok'=>false,'error'=>'Method not allowed'],405);
        }
        $q = strtolower((string)($_GET['kpi'] ?? 'overview'));
        switch ($q) {
            case 'overview':         $this->overview(); break;
            case 'bycategory':       $this->byCategory(); break;
            case 'lowstock':         $this->lowStock(); break;
            case 'newitems':         $this->newItems(); break;
            case 'agebuckets':       $this->ageBuckets(); break;
            case 'pricebuckets':     $this->priceBuckets(); break;
            case 'movements':        $this->stockMovements(); break;
            case 'abc':              $this->abcAnalysis(); break;
            default:                 $this->jsonResponse(['ok'=>false,'error'=>'Unknown kpi'],400);
        }
    }

   protected function overview(): void
{
    try {
        // totals + count
        $totals = $this->pdo->query("
            SELECT 
              COUNT(*)                            AS skus,
              COALESCE(SUM(quantity),0)           AS total_qty,
              COALESCE(SUM(quantity*price),0)     AS inventory_value,
              COALESCE(AVG(price),0)              AS avg_price
            FROM products
        ")->fetch(PDO::FETCH_ASSOC);

        $count = (int)$totals['skus'];

        // Безопасная медиана
        $medianPrice = 0.0;
        if ($count > 0) {
            $offset = (int)floor(($count - 1) / 2);
            $limit  = (int)(2 - ($count % 2));

            $stmt = $this->pdo->prepare("
                SELECT AVG(sub.price) AS median_price
                FROM (
                  SELECT price
                  FROM products
                  ORDER BY price
                  LIMIT :lim OFFSET :off
                ) AS sub
            ");
            $stmt->bindValue(':lim', $limit,  PDO::PARAM_INT);
            $stmt->bindValue(':off', $offset, PDO::PARAM_INT);
            $stmt->execute();
            $medianPrice = (float)$stmt->fetchColumn();
        }

        // low stock count (<= threshold)
        $thr = intval($_GET['threshold'] ?? 5);
        $stmt = $this->pdo->prepare("SELECT COUNT(*) FROM products WHERE quantity <= :t");
        $stmt->execute([':t' => $thr]);
        $low = (int)$stmt->fetchColumn();

        // top value items
        $topValue = $this->pdo->query("
            SELECT id,name,quantity,price,(quantity*price) AS value
            FROM products ORDER BY value DESC LIMIT 10
        ")->fetchAll(PDO::FETCH_ASSOC);

        $this->jsonResponse(['ok'=>true, 'data'=>[
            'skus'            => (int)$totals['skus'],
            'total_qty'       => (int)$totals['total_qty'],
            'inventory_value' => (float)$totals['inventory_value'],
            'avg_price'       => (float)$totals['avg_price'],
            'median_price'    => $medianPrice,
            'low_stock_count' => $low,
            'top_value'       => $topValue,
        ]]);
    } catch (\Throwable $e) {
        // вернём читаемую ошибку, чтобы фронт мог показать текст
        $this->jsonResponse(['ok'=>false, 'error'=>'overview failed: '.$e->getMessage()], 500);
    }
}


    /** Разрез по категориям */
    protected function byCategory(): void
    {
        $thr = intval($_GET['threshold'] ?? 5);
        $rows = $this->pdo->query("
            SELECT category,
                   COUNT(*)                         AS skus,
                   COALESCE(SUM(quantity),0)        AS qty,
                   COALESCE(SUM(quantity*price),0)  AS value,
                   COALESCE(AVG(price),0)           AS avg_price,
                   SUM(CASE WHEN quantity <= {$thr} THEN 1 ELSE 0 END) AS low_count
            FROM products
            GROUP BY category
            ORDER BY value DESC
        ")->fetchAll(PDO::FETCH_ASSOC);

        $this->jsonResponse(['ok'=>true,'rows'=>$rows]);
    }

    /** Список low-stock позиций */
    protected function lowStock(): void
    {
        $thr = intval($_GET['threshold'] ?? 5);
        $limit = max(1, min(1000, intval($_GET['limit'] ?? 200)));
        $stmt = $this->pdo->prepare("
            SELECT id,name,category,quantity,price,(quantity*price) AS value
            FROM products
            WHERE quantity <= :t
            ORDER BY quantity ASC, value DESC
            LIMIT :l
        ");
        $stmt->bindValue(':t',$thr,\PDO::PARAM_INT);
        $stmt->bindValue(':l',$limit,\PDO::PARAM_INT);
        $stmt->execute();
        $this->jsonResponse(['ok'=>true,'items'=>$stmt->fetchAll(PDO::FETCH_ASSOC)]);
    }

    /** Новые позиции за последние N дней */
    protected function newItems(): void
    {
        $days = max(1, min(365, intval($_GET['days'] ?? 30)));
        $stmt = $this->pdo->prepare("
            SELECT id,name,category,quantity,price,created_at
            FROM products
            WHERE created_at >= (NOW() - INTERVAL :d DAY)
            ORDER BY created_at DESC
        ");
        $stmt->bindValue(':d',$days,\PDO::PARAM_INT);
        $stmt->execute();
        $this->jsonResponse(['ok'=>true,'items'=>$stmt->fetchAll(PDO::FETCH_ASSOC)]);
    }

    /** Возрастные корзины по created_at */
    protected function ageBuckets(): void
    {
        $rows = $this->pdo->query("
            SELECT
              SUM(CASE WHEN created_at >= NOW() - INTERVAL 7 DAY  THEN 1 ELSE 0 END)  AS d_0_7,
              SUM(CASE WHEN created_at <  NOW() - INTERVAL 7 DAY 
                        AND created_at >= NOW() - INTERVAL 30 DAY THEN 1 ELSE 0 END) AS d_8_30,
              SUM(CASE WHEN created_at <  NOW() - INTERVAL 30 DAY
                        AND created_at >= NOW() - INTERVAL 90 DAY THEN 1 ELSE 0 END) AS d_31_90,
              SUM(CASE WHEN created_at <  NOW() - INTERVAL 90 DAY THEN 1 ELSE 0 END) AS d_90_plus
            FROM products
        ")->fetch(PDO::FETCH_ASSOC);

        $this->jsonResponse(['ok'=>true,'buckets'=>$rows]);
    }

    /** Гистограмма цен по корзинам */
    protected function priceBuckets(): void
    {
        // безопасные алиасы: p_lt_5, p_5_10, ...
        $rows = $this->pdo->query("
            SELECT
              SUM(price < 5)                                   AS p_lt_5,
              SUM(price >= 5   AND price < 10)                 AS p_5_10,
              SUM(price >= 10  AND price < 20)                 AS p_10_20,
              SUM(price >= 20  AND price < 50)                 AS p_20_50,
              SUM(price >= 50  AND price < 100)                AS p_50_100,
              SUM(price >= 100 AND price < 200)                AS p_100_200,
              SUM(price >= 200)                                AS p_200_plus
            FROM products
        ")->fetch(PDO::FETCH_ASSOC);

        $this->jsonResponse(['ok'=>true,'buckets'=>$rows]);
    }

    /** Движения: дневные приток/отток и ТОП корректировок */
    protected function stockMovements(): void
    {
        $days = max(1, min(180, intval($_GET['days'] ?? 30)));

        $stmt = $this->pdo->prepare("
            SELECT DATE(created_at) AS d,
                   SUM(CASE WHEN delta_qty>0 THEN delta_qty ELSE 0 END) AS inflow,
                   SUM(CASE WHEN delta_qty<0 THEN -delta_qty ELSE 0 END) AS outflow,
                   SUM(delta_qty) AS net
            FROM stock_logs
            WHERE created_at >= (NOW() - INTERVAL :d DAY)
            GROUP BY DATE(created_at)
            ORDER BY d ASC
        ");
        $stmt->bindValue(':d',$days,\PDO::PARAM_INT);
        $stmt->execute();
        $perDay = $stmt->fetchAll(PDO::FETCH_ASSOC);

        $top = $this->pdo->prepare("
            SELECT p.id, p.name, p.category,
                   SUM(ABS(l.delta_qty)) AS total_moves
            FROM stock_logs l
            JOIN products p ON p.id = l.product_id
            WHERE l.created_at >= (NOW() - INTERVAL :d DAY)
            GROUP BY p.id, p.name, p.category
            ORDER BY total_moves DESC
            LIMIT 20
        ");
        $top->bindValue(':d',$days,\PDO::PARAM_INT);
        $top->execute();

        $this->jsonResponse(['ok'=>true,'perDay'=>$perDay,'top'=>$top->fetchAll(PDO::FETCH_ASSOC)]);
    }

    /** ABC-анализ по текущей стоимости (A≈80% стоимости, затем B, C) */
    protected function abcAnalysis(): void
    {
        $rows = $this->pdo->query("
            SELECT id, name, category, quantity, price, (quantity*price) AS value
            FROM products
            ORDER BY value DESC
        ")->fetchAll(PDO::FETCH_ASSOC);

        $totalValue = array_sum(array_map(fn($r)=>(float)$r['value'], $rows)) ?: 1.0;
        $cum = 0.0;
        foreach ($rows as &$r) {
            $cum += (float)$r['value'];
            $share = $cum / $totalValue;
            $r['cum_share'] = $share;
            $r['class'] = ($share <= 0.80) ? 'A' : (($share <= 0.95) ? 'B' : 'C');
        }
        unset($r);

        $this->jsonResponse(['ok'=>true,'total_value'=>$totalValue,'items'=>$rows]);
    }
}
