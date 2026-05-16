// Компонент печати чека — вызывается после успешной продажи

export function printReceipt(sale, storeName = "Мой Магазин") {
  const fmt = (n) => Number(n || 0).toLocaleString("ru-KZ") + " ₸";
  const dt = new Date(sale.created_at || new Date()).toLocaleString("ru-KZ");

  const paymentLabel = {
    cash:      "Наличные",
    kaspi_pos: "Kaspi POS",
    kaspi_qr:  "Kaspi QR",
  }[sale.payment_type] || sale.payment_type;

  const itemsHTML = (sale.items || []).map((item) => `
    <tr>
      <td style="padding:3px 0">${item.product_name}</td>
      <td style="text-align:center;padding:3px 4px">${item.qty}</td>
      <td style="text-align:right;padding:3px 0">${fmt(item.price)}</td>
      <td style="text-align:right;padding:3px 0;font-weight:bold">${fmt(item.subtotal)}</td>
    </tr>
  `).join("");

  const html = `
    <!DOCTYPE html>
    <html lang="ru">
    <head>
      <meta charset="UTF-8">
      <title>Чек</title>
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body {
          font-family: 'Courier New', monospace;
          font-size: 12px;
          width: 80mm;
          padding: 4mm;
          color: #000;
        }
        .center { text-align: center; }
        .bold { font-weight: bold; }
        .large { font-size: 16px; }
        .divider { border-top: 1px dashed #000; margin: 6px 0; }
        table { width: 100%; border-collapse: collapse; }
        th { font-size: 10px; text-align: left; border-bottom: 1px solid #000; padding: 2px 0; }
        th:nth-child(2), th:nth-child(3), th:nth-child(4) { text-align: right; }
        .total-row td { font-size: 14px; font-weight: bold; padding-top: 6px; }
        .footer { font-size: 10px; color: #444; text-align: center; margin-top: 8px; }
        @media print {
          body { width: 80mm; }
          @page { margin: 0; size: 80mm auto; }
        }
      </style>
    </head>
    <body>
      <div class="center bold large" style="margin-bottom:4px">${storeName}</div>
      <div class="center" style="font-size:10px;color:#444">${dt}</div>
      <div class="center" style="font-size:10px;margin-bottom:4px">Кассир: ${sale.cashier_name || "—"}</div>
      <div class="divider"></div>

      <table>
        <thead>
          <tr>
            <th>Товар</th>
            <th style="text-align:center">Кол</th>
            <th style="text-align:right">Цена</th>
            <th style="text-align:right">Сумма</th>
          </tr>
        </thead>
        <tbody>${itemsHTML}</tbody>
        <tbody>
          <tr class="total-row">
            <td colspan="3">ИТОГО:</td>
            <td style="text-align:right">${fmt(sale.total_amount)}</td>
          </tr>
        </tbody>
      </table>

      <div class="divider"></div>
      <div style="display:flex;justify-content:space-between;font-size:11px">
        <span>Способ оплаты:</span>
        <span class="bold">${paymentLabel}</span>
      </div>
      ${sale.kaspi_fee > 0 ? `
      <div style="display:flex;justify-content:space-between;font-size:10px;color:#666;margin-top:2px">
        <span>Комиссия Kaspi:</span>
        <span>${fmt(sale.kaspi_fee)}</span>
      </div>` : ""}

      <div class="divider"></div>
      <div class="footer">Спасибо за покупку!</div>
      <div class="footer" style="margin-top:2px;font-size:9px">Чек №: ${String(sale.id).slice(0, 8).toUpperCase()}</div>
    </body>
    </html>
  `;

  const win = window.open("", "_blank", "width=400,height=600");
  if (!win) return; // Попап заблокирован
  win.document.write(html);
  win.document.close();
  win.focus();
  setTimeout(() => {
    win.print();
    win.close();
  }, 300);
}
