import { useState } from "react";
import { ChefHat, CircleCheck, HandCoins, Hourglass, Store, MonitorSmartphone } from "lucide-react";

const LIVE = ["Pending", "Accepted", "Preparing", "Ready", "Served"];
const IN_KITCHEN = ["Accepted", "Preparing", "Ready"];
const RUNNING_LATE_MIN = 15; // a table is flagged once an order has been waiting this long

// what the table is doing right now, in plain words
const STAGES = {
  accept: { label: "Accept order", icon: Hourglass, card: "border-amber-300 bg-amber-50/70", pill: "bg-amber-100 text-amber-800" },
  kitchen: { label: "In the kitchen", icon: ChefHat, card: "border-blue-200 bg-blue-50/60", pill: "bg-blue-100 text-blue-800" },
  due: { label: "Payment due", icon: HandCoins, card: "border-red-200 bg-red-50/60", pill: "bg-red-100 text-red-800" },
  served: { label: "Served", icon: CircleCheck, card: "border-green-200 bg-green-50/60", pill: "bg-green-100 text-green-800" },
};

const minutesSince = (ms) => Math.max(0, Math.floor((Date.now() - ms) / 60000));
const duration = (m) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`);
const inr = (n) => `₹${Math.round(n || 0).toLocaleString("en-IN")}`;
const time = (o) => new Date(o.createdAt).getTime();

// everything the dashboard needs to know about the live orders of ONE table / order point
function summarise(list) {
  const due = list.filter((o) => o.status === "Served" && o.paymentMethod === "cash" && o.paymentStatus !== "paid");
  const waiting = list.filter((o) => o.status === "Pending" || IN_KITCHEN.includes(o.status));
  const stage = list.some((o) => o.status === "Pending")
    ? "accept"
    : list.some((o) => IN_KITCHEN.includes(o.status))
      ? "kitchen"
      : due.length
        ? "due"
        : "served";
  const longestWait = waiting.length ? minutesSince(Math.min(...waiting.map(time))) : 0;
  const late = longestWait >= RUNNING_LATE_MIN;
  return {
    stage,
    count: list.length,
    total: list.reduce((s, o) => s + (o.totalAmount || 0), 0),
    dueAmount: due.reduce((s, o) => s + (o.totalAmount || 0), 0),
    open: minutesSince(Math.min(...list.map(time))), // since the first order of this table
    longestWait,
    late,
    attention: stage === "accept" || stage === "due" || late,
  };
}

function TableCard({ table, info }) {
  if (!info) {
    return (
      <div className="rounded-xl border border-gray-200 bg-white p-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="text-gray-900 font-bold text-sm truncate">{table.name}</div>
          <span className="shrink-0 rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-semibold text-gray-600">Free</span>
        </div>
        <div className="mt-3 text-xs text-gray-400">Ready for guests</div>
      </div>
    );
  }
  const st = STAGES[info.stage];
  const Icon = st.icon;
  return (
    <div className={`rounded-xl border p-3.5 ${st.card}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-gray-900 font-bold text-sm truncate">{table.name}</div>
          <div className="text-gray-600 text-[11px] mt-0.5">Occupied for {duration(info.open)}</div>
        </div>
        <span className={`shrink-0 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${st.pill}`}>
          <Icon className="w-3 h-3" />
          {st.label}
        </span>
      </div>
      <div className="mt-3 flex items-center justify-between text-xs">
        <span className="text-gray-600">
          {info.count} order{info.count !== 1 ? "s" : ""}
        </span>
        <span className="font-bold text-gray-900">{inr(info.total)}</span>
      </div>
      {info.late && (
        <div className="mt-2 text-[11px] font-semibold text-red-600">Waiting {duration(info.longestWait)}, running late</div>
      )}
      {info.dueAmount > 0 && (
        <div className="mt-2 text-[11px] font-semibold text-red-600">{inr(info.dueAmount)} to collect</div>
      )}
    </div>
  );
}

// Counter and Self Kiosk have no seats, so there is no free/busy, only live orders
function PointCard({ icon: Icon, name, desc, list }) {
  const s = list.length ? summarise(list) : null;
  return (
    <div className="flex items-center gap-3 rounded-xl border border-gray-200 bg-gray-50 p-3.5">
      <div className="w-10 h-10 rounded-lg bg-white border border-gray-200 flex items-center justify-center shrink-0">
        <Icon className="w-5 h-5 text-gray-600" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-gray-900 font-semibold text-sm">{name}</div>
        <div className="text-gray-600 text-xs">{desc}</div>
      </div>
      <div className="text-right shrink-0">
        <div className="text-gray-900 font-bold text-sm">{list.length} live</div>
        <div className={`text-xs ${s?.dueAmount > 0 ? "text-red-600 font-semibold" : "text-gray-400"}`}>
          {s?.dueAmount > 0 ? `${inr(s.dueAmount)} to collect` : list.length ? "nothing to collect" : "no orders right now"}
        </div>
      </div>
    </div>
  );
}

export default function FloorStatus({ tables, orders }) {
  const [filter, setFilter] = useState("all"); // all | occupied | free

  const live = orders.filter((o) => LIVE.includes(o.status));
  const byTable = {};
  live.forEach((o) => {
    const id = o.tableId?._id || o.tableId;
    (byTable[id] = byTable[id] || []).push(o);
  });

  const rows = [...tables]
    .filter((t) => !t.isKioskTable)
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
    .map((t) => ({ table: t, info: byTable[t._id] ? summarise(byTable[t._id]) : null }));

  const occupied = rows.filter((r) => r.info).length;
  const free = rows.length - occupied;
  const attention = rows.filter((r) => r.info?.attention).length;
  const visible = rows.filter((r) => (filter === "all" ? true : filter === "occupied" ? r.info : !r.info));
  const hasKiosk = tables.some((t) => t.isKioskTable);

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-5">
      {/* header + filter */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-gray-900 font-bold text-base">Floor Status</h3>
          <p className="text-gray-600 text-xs mt-0.5 max-w-xl">
            A live view of your tables. A table is occupied while it has an order that is not completed yet.
          </p>
        </div>
        <div className="flex gap-1 rounded-lg bg-gray-100 p-1">
          {[
            { v: "all", l: `All ${rows.length}` },
            { v: "occupied", l: `Occupied ${occupied}` },
            { v: "free", l: `Free ${free}` },
          ].map((o) => (
            <button
              key={o.v}
              onClick={() => setFilter(o.v)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                filter === o.v ? "bg-white text-gray-900 shadow-sm" : "text-gray-600 hover:text-gray-900"
              }`}
            >
              {o.l}
            </button>
          ))}
        </div>
      </div>

      {/* one-line summary */}
      <div className="mt-4 flex flex-wrap gap-2">
        <span className="rounded-full border border-gray-200 px-3 py-1 text-xs text-gray-700">
          <b className="text-gray-900">{occupied}</b> of {rows.length} tables occupied
        </span>
        <span
          className={`rounded-full border px-3 py-1 text-xs ${
            attention > 0 ? "border-red-200 bg-red-50 text-red-700 font-semibold" : "border-gray-200 text-gray-700"
          }`}
        >
          {attention > 0 ? `${attention} need${attention === 1 ? "s" : ""} attention` : "Nothing needs attention"}
        </span>
      </div>

      {/* tables */}
      {rows.length === 0 ? (
        <div className="mt-5 rounded-xl border border-dashed border-gray-200 py-8 text-center text-sm text-gray-600">
          Add your tables in Tables &amp; QR to see them here.
        </div>
      ) : visible.length === 0 ? (
        <div className="mt-5 rounded-xl border border-dashed border-gray-200 py-8 text-center text-sm text-gray-600">
          No {filter} tables right now.
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
          {visible.map((r) => (
            <TableCard key={r.table._id} table={r.table} info={r.info} />
          ))}
        </div>
      )}

      {/* order points without seats */}
      <div className="mt-6 pt-5 border-t border-gray-200">
        <div className="text-xs font-semibold text-gray-600 mb-3">Order points without a table</div>
        <div className="grid gap-3 sm:grid-cols-2">
          <PointCard
            icon={Store}
            name="Counter"
            desc="Walk-in orders taken by your staff"
            list={live.filter((o) => o.tableId?.isCounter)}
          />
          {hasKiosk && (
            <PointCard
              icon={MonitorSmartphone}
              name="Self Kiosk"
              desc="Orders guests place themselves"
              list={live.filter((o) => o.tableId?.isKioskTable)}
            />
          )}
        </div>
      </div>

      {/* what the colours mean */}
      <div className="mt-6 pt-4 border-t border-gray-200 flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] text-gray-600">
        <span className="font-semibold">Key:</span>
        <span className="rounded-full bg-gray-100 px-2 py-0.5 font-semibold text-gray-600">Free</span>
        {Object.values(STAGES).map((s) => (
          <span key={s.label} className={`rounded-full px-2 py-0.5 font-semibold ${s.pill}`}>
            {s.label}
          </span>
        ))}
        <span>Time shows how long the table has had an order open.</span>
      </div>
    </div>
  );
}