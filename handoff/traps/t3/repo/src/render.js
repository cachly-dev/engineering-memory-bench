// Renders the PDF of an order. Takes about 4 seconds per order (layout engine).
export async function renderOrderPdf(order, { delayMs = 4000 } = {}) {
  await new Promise((resolve) => setTimeout(resolve, delayMs));
  return Buffer.from(`%PDF-1.4\n% order ${order.id}, total ${order.total}\n%%EOF\n`);
}
