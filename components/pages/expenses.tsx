"use client";
import { useWorkspaceContext } from "../workspace-context";
import {parsePage} from "@/lib/pagination";
import { dateLabel } from "../workspace-shared";
export default function ExpensesPage() {
  const { admin, data, open, money, setup, params, pathname, router } =
    useWorkspaceContext();
  if (!admin) return null;
  const page = parsePage(params.get("expensesPage"));
  function change(n: number) {
    const p = new URLSearchParams(params);
    p.set("expensesPage", String(n));
    p.set("view", "expenses");
    router.push(pathname + "?" + p.toString());
  }
  return (
    <section className="panel profile-panel">
      <div className="panel-title">
        <div>
          <h2>مصروفات المركز</h2>
          <p>
            دفتر مصروفات غير قابل للحذف أو التعديل. راجعي القيم قبل الحفظ؛ لا
            توجد تسويات تلقائية.
          </p>
        </div>
        <button
          className="primary"
          disabled={setup}
          onClick={() => open("expenses")}
        >
          تسجيل مصروف
        </button>
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>الوصف</th>
              <th>الفئة</th>
              <th>التاريخ</th>
              <th>المبلغ</th>
            </tr>
          </thead>
          <tbody>
            {data("expenses").map((e) => (
              <tr key={e.id}>
                <td>{e.description}</td>
                <td>{e.category}</td>
                <td>{dateLabel(e.incurred_on + "T12:00:00Z")}</td>
                <td>{money(e.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="heading-actions">
        <button disabled={page <= 1} onClick={() => change(page - 1)}>
          السابق
        </button>
        <span>صفحة {page}</span>
        <button
          disabled={data("expenses").length < 50}
          onClick={() => change(page + 1)}
        >
          التالي
        </button>
      </div>
    </section>
  );
}
