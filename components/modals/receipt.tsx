"use client";
import FocusDialog from "./focus-dialog";
type Receipt = {
  id: string;
  receipt_no?: number | string;
  amount: number | string;
  created_at: string;
  method: string;
  patient: string;
};
export default function ReceiptDialog({
  receipt,
  center,
  currency,
  onClose,
}: {
  receipt: Receipt;
  center: string;
  currency: string;
  onClose: () => void;
}) {
  return (
    <FocusDialog onClose={onClose} labelledBy="receipt-title">
      <article data-receipt className="premium-receipt">
        <img
          src="/brand/idrak-symbol.webp"
          width="60"
          height="60"
          alt="شعار إدراك"
        />
        <p>من الإدراك تبدأ الرحلة</p>
        <h2 id="receipt-title">إيصال دفعة — {center}</h2>
        <dl>
          <dt>رقم الإيصال</dt>
          <dd dir="ltr">
            {receipt.receipt_no
              ? `IDR-${String(receipt.receipt_no).padStart(8, "0")}`
              : receipt.id}
          </dd>
          <dt>صاحب الملف</dt>
          <dd>{receipt.patient}</dd>
          <dt>المبلغ</dt>
          <dd>
            {new Intl.NumberFormat("ar-PS", {
              style: "currency",
              currency,
            }).format(Number(receipt.amount))}
          </dd>
          <dt>الطريقة</dt>
          <dd>{receipt.method}</dd>
          <dt>تاريخ التحصيل — فلسطين</dt>
          <dd>
            {new Date(receipt.created_at).toLocaleString("ar-PS", {
              timeZone: "Asia/Gaza",
            })}
          </dd>
        </dl>
        <p>
          رام الله – دوار الساعة – شارع مجمع فلسطين الطبي – برج الأمواج B5. ·
          0569296716
        </p>
        <p>هذا إيصال بالدفعة المحددة فقط، وليس كشف حساب شاملًا.</p>
      </article>
      <div className="modal-actions no-print">
        <button className="primary" onClick={() => window.print()}>
          طباعة الإيصال
        </button>
        <button className="secondary" onClick={onClose}>
          إغلاق
        </button>
      </div>
    </FocusDialog>
  );
}
