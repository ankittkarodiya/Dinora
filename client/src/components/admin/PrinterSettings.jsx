import { useState } from "react";
import { Printer, Plug, Info } from "lucide-react";
import toast from "react-hot-toast";

import KitchenSlip from "./KitchenSlip";
import { loadPrintSettings, savePrintSettings } from "../../utils/printSettings";
import { usbSupported, pairPrinter, getPairedPrinter } from "../../utils/thermalPrinter";

const SAMPLE_ORDER = {
  _id: "000000000000000000000000",
  items: [
    { name: "Paneer Tikka", qty: 2, price: 240 },
    { name: "Garlic Naan", qty: 1, price: 60 },
  ],
  subtotal: 540,
  gstPercent: 5,
  gstAmount: 27,
  totalAmount: 567,
  paymentMethod: "online",
  tableId: { name: "Counter" },
  createdAt: new Date().toISOString(),
};

const seg = (active) =>
  `flex-1 h-9 rounded-md border text-sm font-semibold transition-all duration-150 cursor-pointer active:scale-[0.98] ${
    active ? "bg-blue-700 border-blue-700 text-white" : "bg-gray-100 border-gray-300 text-gray-800 hover:bg-gray-200"
  }`;

function Toggle({ on, onChange, label, hint }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!on)}
      className="w-full flex items-center justify-between gap-4 text-left cursor-pointer"
    >
      <span>
        <span className="block text-sm font-medium text-gray-900">{label}</span>
        {hint && <span className="block text-xs text-gray-600 mt-0.5">{hint}</span>}
      </span>
      <span className={`relative w-10 h-6 rounded-full shrink-0 transition-colors ${on ? "bg-blue-700" : "bg-gray-300"}`}>
        <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-all ${on ? "left-[18px]" : "left-0.5"}`} />
      </span>
    </button>
  );
}

export default function PrinterSettings() {
  const [s, setS] = useState(loadPrintSettings);
  const [usbName, setUsbName] = useState(null);
  const [testing, setTesting] = useState(false);

  const update = (patch) => {
    const next = { ...s, ...patch };
    setS(next);
    savePrintSettings(next);
  };

  const connect = async () => {
    try {
      const device = await pairPrinter();
      setUsbName(device.productName || "USB printer");
      update({ mode: "usb", usbVendorId: device.vendorId, usbProductId: device.productId });
      toast.success("Printer connected");
    } catch (err) {
      if (err?.name !== "NotFoundError") toast.error(err.message || "Could not connect the printer");
    }
  };

  const checkConnection = async () => {
    try {
      const device = await getPairedPrinter();
      setUsbName(device ? device.productName || "USB printer" : null);
      if (!device) toast.error("No printer connected yet");
    } catch (err) {
      toast.error(err.message || "Could not reach the printer");
    }
  };

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-5">
      <div className="flex items-center gap-2 mb-1">
        <Printer className="w-4 h-4 text-gray-900" />
        <h3 className="text-gray-900 font-bold text-sm">Bill Printing</h3>
      </div>
      <p className="text-xs text-gray-600 mb-5">
        Saved on this device only, so every counter computer or phone can have its own printer.
      </p>

      {/* method */}
      <div className="text-xs font-medium text-gray-600 mb-2">Print method</div>
      <div className="flex gap-2">
        <button className={seg(s.mode === "browser")} onClick={() => update({ mode: "browser" })}>
          Browser print
        </button>
        <button className={seg(s.mode === "usb")} onClick={() => update({ mode: "usb" })}>
          Direct to USB printer
        </button>
      </div>
      <p className="text-xs text-gray-600 mt-2 flex gap-1.5">
        <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
        {s.mode === "browser"
          ? "Works with any installed printer. To skip the print window completely, turn on silent printing (steps below)."
          : "Sends the bill straight to the thermal printer, with no window at all. Needs a USB connection."}
      </p>

      {s.mode === "usb" && (
        <div className="mt-3 rounded-xl border border-gray-200 bg-gray-50 p-3">
          {usbSupported() ? (
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={connect}
                className="h-9 px-4 rounded-md bg-blue-700 hover:bg-blue-800 active:bg-blue-900 text-white text-sm font-semibold flex items-center gap-2 cursor-pointer transition-all duration-150"
              >
                <Plug className="w-4 h-4" /> {s.usbVendorId != null ? "Change printer" : "Connect printer"}
              </button>
              <button
                onClick={checkConnection}
                className="h-9 px-4 rounded-md border border-gray-300 bg-white hover:bg-gray-100 text-gray-800 text-sm font-semibold cursor-pointer transition-all duration-150"
              >
                Check connection
              </button>
              <span className="text-xs text-gray-600">
                {usbName ? `Connected: ${usbName}` : s.usbVendorId != null ? "Paired earlier" : "Not connected yet"}
              </span>
            </div>
          ) : (
            <p className="text-xs text-red-600">
              This browser cannot talk to USB devices. Use Chrome or Edge, or switch to Browser print.
            </p>
          )}
          <p className="text-xs text-gray-600 mt-2">
            Windows: the printer must use the WinUSB driver (for example with the free Zadig tool), otherwise Windows
            keeps it for itself. Android, Mac, Linux and Chromebook work directly.
          </p>
        </div>
      )}

      {/* paper + copies */}
      <div className="grid grid-cols-2 gap-4 mt-5">
        <div>
          <div className="text-xs font-medium text-gray-600 mb-2">Paper width</div>
          <div className="flex gap-2">
            <button className={seg(s.paper === 58)} onClick={() => update({ paper: 58 })}>58 mm</button>
            <button className={seg(s.paper === 80)} onClick={() => update({ paper: 80 })}>80 mm</button>
          </div>
        </div>
        <div>
          <div className="text-xs font-medium text-gray-600 mb-2">Copies per bill</div>
          <div className="flex items-center h-9 rounded-md border border-gray-300 bg-gray-100 overflow-hidden">
            <button
              onClick={() => update({ copies: Math.max(1, s.copies - 1) })}
              className="w-10 h-9 text-lg font-semibold text-gray-800 hover:bg-gray-200 cursor-pointer"
            >
              −
            </button>
            <span className="flex-1 text-center text-sm font-bold text-gray-900">{s.copies}</span>
            <button
              onClick={() => update({ copies: Math.min(5, s.copies + 1) })}
              className="w-10 h-9 text-lg font-semibold text-gray-800 hover:bg-gray-200 cursor-pointer"
            >
              +
            </button>
          </div>
        </div>
      </div>

      {/* footer text */}
      <div className="mt-5">
        <div className="text-xs font-medium text-gray-600 mb-2">Message at the bottom of the bill</div>
        <input
          value={s.footer}
          maxLength={40}
          onChange={(e) => update({ footer: e.target.value })}
          placeholder="THANK YOU. VISIT AGAIN."
          className="w-full h-9 rounded-md border border-gray-300 px-3 text-sm text-gray-900 outline-none focus:border-blue-600"
        />
      </div>

      {/* switches */}
      <div className="mt-5 space-y-4">
        <Toggle
          on={s.autoPrintCounter}
          onChange={(v) => update({ autoPrintCounter: v })}
          label="Print automatically after a counter order"
          hint="The bill prints the moment you place the order."
        />
        <Toggle
          on={s.showPoweredBy}
          onChange={(v) => update({ showPoweredBy: v })}
          label={'Show "Powered by Dinora"'}
        />
        {s.mode === "usb" && (
          <>
            <Toggle on={s.cut} onChange={(v) => update({ cut: v })} label="Cut the paper after each bill" />
            <Toggle
              on={s.openDrawer}
              onChange={(v) => update({ openDrawer: v })}
              label="Open the cash drawer after printing"
              hint="Only if a cash drawer is plugged into the printer."
            />
          </>
        )}
      </div>

      <button
        onClick={() => setTesting(true)}
        className="mt-5 w-full h-10 rounded-md border border-gray-300 bg-gray-100 hover:bg-gray-200 active:bg-gray-300 text-gray-900 text-sm font-semibold cursor-pointer transition-all duration-150"
      >
        Print a test bill
      </button>

      {/* silent printing help */}
      <details className="mt-5 group">
        <summary className="text-xs font-semibold text-blue-700 cursor-pointer list-none">
          How to print with no window at all (Windows, Browser print)
        </summary>
        <ol className="mt-2 list-decimal pl-5 space-y-1 text-xs text-gray-600 leading-relaxed">
          <li>Install the printer and make it the default printer in Windows.</li>
          <li>In the printer preferences, set the paper size to your roll (58 or 80 mm) and the margins to 0.</li>
          <li>Close Chrome. Right-click your Chrome shortcut, choose Properties.</li>
          <li>
            In "Target", add a space and <span className="font-mono">--kiosk-printing</span> at the very end, then OK.
          </li>
          <li>Open Dinora from that shortcut. Print Bill now prints at once, with no window.</li>
        </ol>
      </details>

      {testing && (
        <KitchenSlip order={SAMPLE_ORDER} onClose={() => setTesting(false)} onPrinted={() => {}} hideNote closeLabel="Close" />
      )}
    </div>
  );
}