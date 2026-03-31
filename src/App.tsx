import { useState, useEffect, useCallback, useRef } from 'react';
import { Printer, Save, RotateCcw, Trash2, Edit, X, Search, Plus } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Invoice, InvoiceItem } from './types';
import { numberToWords } from './utils/numberToWords';

const TAX_OPTIONS = [0, 5, 18, 20, 40];

const INITIAL_ITEMS: InvoiceItem[] = Array.from({ length: 10 }, (_, i) => ({
  id: Math.random().toString(36).substr(2, 9),
  srNo: i + 1,
  particulars: '',
  hsn: '',
  qty: 1,
  rate: 0,
  taxRate: 0,
  cgstRate: 0,
  sgstRate: 0,
  amount: 0,
}));

const INITIAL_INVOICE: Invoice = {
  id: '',
  billTo: '',
  billNumber: '',
  gstinNumber: '',
  dated: '',
  address: '',
  purchaseOrder: '',
  items: INITIAL_ITEMS,
  roundOff: true,
  createdAt: Date.now(),
};

export default function App() {
  const [invoice, setInvoice] = useState<Invoice>(INITIAL_INVOICE);
  const [register, setRegister] = useState<Invoice[]>(() => {
    const saved = localStorage.getItem('invoice_register');
    return saved ? JSON.parse(saved) : [];
  });
  const [showRegister, setShowRegister] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const printRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    localStorage.setItem('invoice_register', JSON.stringify(register));
  }, [register]);

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (e.altKey && e.key.toLowerCase() === 's') {
      e.preventDefault();
      setShowRegister(prev => !prev);
    }
  }, []);

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  const deleteItem = (index: number) => {
    if (invoice.items.length <= 1) return;
    const newItems = invoice.items.filter((_, i) => i !== index).map((item, i) => ({ ...item, srNo: i + 1 }));
    setInvoice({ ...invoice, items: newItems });
  };

  const updateItem = (index: number, field: keyof InvoiceItem, value: any) => {
    const newItems = [...invoice.items];
    const item = { ...newItems[index], [field]: value };

    if (field === 'rate' || field === 'qty' || field === 'taxRate') {
      const rate = Number(item.rate) || 0;
      const qty = Number(item.qty) || 0;
      const taxRate = Number(item.taxRate) || 0;

      const baseAmount = rate * qty;
      item.amount = baseAmount;
      item.cgstRate = (baseAmount * (taxRate / 2)) / 100;
      item.sgstRate = (baseAmount * (taxRate / 2)) / 100;
    }

    newItems[index] = item;
    setInvoice({ ...invoice, items: newItems });
  };

  const calculateTotals = () => {
    const subTotal = invoice.items.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
    const cgstTotal = invoice.items.reduce((sum, item) => sum + (item.cgstRate || 0), 0);
    const sgstTotal = invoice.items.reduce((sum, item) => sum + (item.sgstRate || 0), 0);
    const total = subTotal + cgstTotal + sgstTotal;
    
    let grandTotal = total;
    let roundOffValue = 0;

    if (invoice.roundOff) {
      grandTotal = Math.round(total);
      roundOffValue = grandTotal - total;
    }

    // HSN Summary logic
    const hsnSummaryMap = new Map<string, { cgst: number; sgst: number; total: number }>();
    invoice.items.forEach(item => {
      if (item.hsn && (item.amount > 0 || item.cgstRate > 0 || item.sgstRate > 0)) {
        const current = hsnSummaryMap.get(item.hsn) || { cgst: 0, sgst: 0, total: 0 };
        current.cgst += item.cgstRate;
        current.sgst += item.sgstRate;
        current.total += item.cgstRate + item.sgstRate;
        hsnSummaryMap.set(item.hsn, current);
      }
    });

    const hsnSummary = Array.from(hsnSummaryMap.entries()).map(([hsn, values]) => ({
      hsn,
      ...values
    }));

    return { subTotal, cgstTotal, sgstTotal, total, roundOffValue, grandTotal, hsnSummary };
  };

  const totals = calculateTotals();

  const handleSave = () => {
    if (invoice.id) {
      // Update existing
      setRegister(prev => prev.map(inv => inv.id === invoice.id ? { ...invoice, createdAt: Date.now() } : inv));
      alert('Invoice updated in register!');
    } else {
      // Save new
      const newInvoice = { ...invoice, id: Math.random().toString(36).substr(2, 9) };
      setRegister(prev => [...prev, newInvoice]);
      
      // Auto increment bill number logic
      const currentBillNum = parseInt(invoice.billNumber);
      if (!isNaN(currentBillNum)) {
        const nextBillNum = (currentBillNum + 1).toString().padStart(invoice.billNumber.length, '0');
        setInvoice({ ...INITIAL_INVOICE, billNumber: nextBillNum });
      } else {
        setInvoice(INITIAL_INVOICE);
      }
      alert('Invoice saved to register!');
    }
  };

  const handleAddRow = () => {
    const newItems = [...invoice.items];
    newItems.push({
      id: Math.random().toString(36).substr(2, 9),
      srNo: newItems.length + 1,
      particulars: '',
      hsn: '',
      qty: 1,
      rate: 0,
      taxRate: 0,
      cgstRate: 0,
      sgstRate: 0,
      amount: 0,
    });
    setInvoice({ ...invoice, items: newItems });
  };

  const handlePrint = () => {
    window.print();
  };

  const handleEdit = (inv: Invoice) => {
    setInvoice(inv);
    setShowRegister(false);
  };

  const handleDelete = () => {
    if (deleteId) {
      setRegister(prev => prev.filter(inv => inv.id !== deleteId));
      setDeleteId(null);
    }
  };

  return (
    <div className="min-h-screen bg-gray-100 p-4 md:p-8 font-sans">
      {/* Main Invoice Editor */}
      <div className="max-w-[210mm] mx-auto bg-white shadow-2xl print:shadow-none print:m-0" id="invoice-container">
        <div className="p-8 border-2 border-black m-4 print:m-0" ref={printRef}>
          {/* Header */}
          <div className="flex justify-between items-start mb-6">
            <div className="text-sm font-bold">GSTIN : 24CMAPK3117Q1ZZ</div>
            <div className="text-sm font-bold">PHONE : 79907 13846</div>
          </div>

          <div className="text-center mb-8">
            <h1 className="text-4xl font-black tracking-wider mb-2">SK ENTERPRISE</h1>
            <p className="text-sm">Shop No 28, Shiv Om Circle, Golden Point, Dared, Phase III, Dared, Jamnagar</p>
          </div>

          <div className="border border-black mb-6">
            <div className="bg-gray-50 border-b border-black text-center py-2 font-bold text-lg">
              TAX INVOICE
            </div>
            <div className="grid grid-cols-2">
              <div className="border-r border-black p-2 flex flex-col">
                <div className="flex border-b border-black pb-1 mb-1">
                  <span className="font-bold w-32 text-sm">Bill To</span>
                  <input 
                    className="flex-1 outline-none text-sm" 
                    placeholder="Bill To"
                    value={invoice.billTo}
                    onChange={e => setInvoice({...invoice, billTo: e.target.value})}
                  />
                </div>
                <div className="flex border-b border-black pb-1 mb-1">
                  <span className="font-bold w-32 text-sm">GSTIN Number</span>
                  <input 
                    className="flex-1 outline-none text-sm" 
                    placeholder="GSTIN Number"
                    value={invoice.gstinNumber}
                    onChange={e => setInvoice({...invoice, gstinNumber: e.target.value})}
                  />
                </div>
                <div className="flex">
                  <span className="font-bold w-32 text-sm">Address</span>
                  <textarea 
                    className="flex-1 outline-none text-sm resize-none" 
                    rows={2}
                    placeholder="Address"
                    value={invoice.address}
                    onChange={e => setInvoice({...invoice, address: e.target.value})}
                  />
                </div>
              </div>
              <div className="p-2 flex flex-col">
                <div className="flex border-b border-black pb-1 mb-1">
                  <span className="font-bold w-32 text-sm">Bill Number</span>
                  <input 
                    className="flex-1 outline-none text-sm" 
                    placeholder="Bill Number"
                    value={invoice.billNumber}
                    onChange={e => setInvoice({...invoice, billNumber: e.target.value})}
                  />
                </div>
                <div className="flex border-b border-black pb-1 mb-1">
                  <span className="font-bold w-32 text-sm">Dated</span>
                  <input 
                    className="flex-1 outline-none text-sm" 
                    placeholder="Dated"
                    value={invoice.dated}
                    onChange={e => setInvoice({...invoice, dated: e.target.value})}
                  />
                </div>
                <div className="flex">
                  <span className="font-bold w-32 text-sm">Purchase Order</span>
                  <input 
                    className="flex-1 outline-none text-sm" 
                    placeholder="Purchase Order"
                    value={invoice.purchaseOrder}
                    onChange={e => setInvoice({...invoice, purchaseOrder: e.target.value})}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Table */}
          <div className="border border-black mb-6 overflow-hidden">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-gray-50 border-b border-black">
                  <th className="border-r border-black p-1 w-10">SR NO</th>
                  <th className="border-r border-black p-1">PARTICULARS</th>
                  <th className="border-r border-black p-1 w-16">HSN</th>
                  <th className="border-r border-black p-1 w-12">QTY</th>
                  <th className="border-r border-black p-1 w-16">RATE</th>
                  <th className="border-r border-black p-1 w-12">TAX</th>
                  <th className="border-r border-black p-1 w-16">CGST</th>
                  <th className="border-r border-black p-1 w-16">SGST</th>
                  <th className="p-1 w-24">AMOUNT</th>
                </tr>
              </thead>
              <tbody>
                {invoice.items.map((item, idx) => (
                  <tr key={item.id} className="border-b border-black h-8">
                    <td className="border-r border-black text-center p-1">{item.srNo}</td>
                    <td className="border-r border-black p-1">
                      <input 
                        className="w-full outline-none" 
                        value={item.particulars}
                        onChange={e => updateItem(idx, 'particulars', e.target.value)}
                        onKeyDown={e => {
                          if (e.key === 'Backspace' && item.particulars === '' && invoice.items.length > 1) {
                            deleteItem(idx);
                          }
                        }}
                      />
                    </td>
                    <td className="border-r border-black p-1">
                      <input 
                        className="w-full outline-none text-center" 
                        value={item.hsn}
                        onChange={e => updateItem(idx, 'hsn', e.target.value)}
                      />
                    </td>
                    <td className="border-r border-black p-1">
                      <input 
                        type="number"
                        className="w-full outline-none text-center" 
                        value={item.qty || ''}
                        onChange={e => updateItem(idx, 'qty', e.target.value)}
                      />
                    </td>
                    <td className="border-r border-black p-1">
                      <input 
                        type="number"
                        className="w-full outline-none text-right" 
                        value={item.rate || ''}
                        onChange={e => updateItem(idx, 'rate', e.target.value)}
                      />
                    </td>
                    <td className="border-r border-black p-1">
                      <select 
                        className="w-full outline-none bg-transparent appearance-none text-center"
                        value={item.taxRate}
                        onChange={e => updateItem(idx, 'taxRate', e.target.value)}
                      >
                        {TAX_OPTIONS.map(opt => <option key={opt} value={opt}>{opt}%</option>)}
                      </select>
                    </td>
                    <td className="border-r border-black p-1 text-right">
                      {item.cgstRate.toFixed(2)}
                    </td>
                    <td className="border-r border-black p-1 text-right">
                      {item.sgstRate.toFixed(2)}
                    </td>
                    <td className="p-1 text-right font-medium">
                      {item.amount.toFixed(2)}
                    </td>
                  </tr>
                ))}
                <tr className="bg-gray-50 font-bold">
                  <td colSpan={8} className="border-r border-black p-2 text-right uppercase tracking-wider">Sub Total</td>
                  <td className="p-2 text-right">{totals.subTotal.toFixed(2)}</td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Add Row Button - Hidden in Print */}
          {/* Removed from here and moved to action area */}

          {/* HSN Summary Section */}
          {totals.hsnSummary.length > 0 && (
            <div className="mb-6 border border-black overflow-hidden">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-gray-50 border-b border-black font-bold">
                    <th className="border-r border-black p-1">HSN/SAC</th>
                    <th className="border-r border-black p-1">CENTRAL TAX (CGST)</th>
                    <th className="border-r border-black p-1">STATE TAX (SGST)</th>
                    <th className="p-1">TOTAL TAX AMOUNT</th>
                  </tr>
                </thead>
                <tbody>
                  {totals.hsnSummary.map((summary, idx) => (
                    <tr key={idx} className="border-b border-black last:border-b-0">
                      <td className="border-r border-black p-1 text-center">{summary.hsn}</td>
                      <td className="border-r border-black p-1 text-right">{summary.cgst.toFixed(2)}</td>
                      <td className="border-r border-black p-1 text-right">{summary.sgst.toFixed(2)}</td>
                      <td className="p-1 text-right">{summary.total.toFixed(2)}</td>
                    </tr>
                  ))}
                  <tr className="bg-gray-50 font-bold border-t border-black">
                    <td className="border-r border-black p-1 text-right">Total</td>
                    <td className="border-r border-black p-1 text-right">{totals.cgstTotal.toFixed(2)}</td>
                    <td className="border-r border-black p-1 text-right">{totals.sgstTotal.toFixed(2)}</td>
                    <td className="p-1 text-right">{(totals.cgstTotal + totals.sgstTotal).toFixed(2)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}

          {/* Footer Section */}
          <div className="flex justify-between items-start min-h-[150px] print:min-h-[350px]">
            <div className="w-1/2 flex flex-col py-2">
              <div className="mb-6">
                <h3 className="font-bold text-sm mb-1 uppercase">Grand Total In Words</h3>
                <p className="text-xs italic text-gray-600">{numberToWords(totals.grandTotal)}</p>
              </div>

              <div>
                <h3 className="font-bold text-sm mb-2 uppercase">Bank Details</h3>
                <div className="text-xs space-y-1">
                  <p>Bank Name: AU Small Finance Bank</p>
                  <p>A/c No: 240221225878542</p>
                  <p>IFSC: AUBL0002142</p>
                </div>
              </div>
            </div>

            <div className="w-1/3 flex flex-col">
              <div className="border border-black flex flex-col">
                {invoice.roundOff && (
                  <div className="flex border-b border-black bg-white">
                    <div className="flex-1 p-2 font-bold text-xs border-r border-black text-center uppercase">Round Off</div>
                    <div className="w-24 p-2 text-right text-xs">{totals.roundOffValue.toFixed(2)}</div>
                  </div>
                )}
                <div className="flex bg-gray-100">
                  <div className="flex-1 p-2 font-black text-sm border-r border-black text-center">GRAND TOTAL</div>
                  <div className="w-24 p-2 text-right text-sm font-black">{totals.grandTotal.toFixed(2)}</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="p-6 flex justify-center gap-8 border-t border-gray-200 print:hidden">
          <button 
            onClick={handleAddRow}
            className="p-3 bg-gray-800 text-white rounded-full hover:bg-gray-900 transition-all shadow-lg hover:scale-110"
            title="Add New Row"
          >
            <Plus size={24} />
          </button>
          <button 
            onClick={handlePrint}
            className="p-3 bg-blue-600 text-white rounded-full hover:bg-blue-700 transition-all shadow-lg hover:scale-110"
            title="Print Invoice"
          >
            <Printer size={24} />
          </button>
          <button 
            onClick={handleSave}
            className="p-3 bg-green-600 text-white rounded-full hover:bg-green-700 transition-all shadow-lg hover:scale-110"
            title="Save to Register"
          >
            <Save size={24} />
          </button>
          <button 
            onClick={() => setInvoice({ ...invoice, roundOff: !invoice.roundOff })}
            className={`p-3 rounded-full transition-all shadow-lg hover:scale-110 ${invoice.roundOff ? 'bg-orange-600 text-white' : 'bg-gray-200 text-gray-600'}`}
            title="Toggle Round Off"
          >
            <RotateCcw size={24} />
          </button>
          <button 
            onClick={() => setInvoice(INITIAL_INVOICE)}
            className="p-3 bg-red-600 text-white rounded-full hover:bg-red-700 transition-all shadow-lg hover:scale-110"
            title="Reset Form"
          >
            <X size={24} />
          </button>
        </div>
      </div>

      {/* Sales Register Modal */}
      <AnimatePresence>
        {showRegister && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className="bg-white w-full max-w-4xl rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
            >
              <div className="p-6 bg-gray-50 border-b flex justify-between items-center">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-blue-100 text-blue-600 rounded-lg">
                    <Search size={20} />
                  </div>
                  <h2 className="text-xl font-bold text-gray-800">Sales Register</h2>
                </div>
                <button 
                  onClick={() => setShowRegister(false)}
                  className="p-2 hover:bg-gray-200 rounded-full transition-colors"
                >
                  <X size={24} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6">
                {register.length === 0 ? (
                  <div className="text-center py-12 text-gray-400">
                    <p className="text-lg">No invoices saved in register yet.</p>
                    <p className="text-sm">Create an invoice and click save to see it here.</p>
                  </div>
                ) : (
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="text-gray-500 text-sm uppercase tracking-wider border-b">
                        <th className="pb-4 font-semibold">Bill #</th>
                        <th className="pb-4 font-semibold">Customer</th>
                        <th className="pb-4 font-semibold">Date</th>
                        <th className="pb-4 font-semibold text-right">Amount</th>
                        <th className="pb-4 font-semibold text-center">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {register.map(inv => {
                        const total = inv.items.reduce((sum, item) => sum + (item.amount || 0) + (item.cgstRate || 0) + (item.sgstRate || 0), 0);
                        const grandTotal = inv.roundOff ? Math.round(total) : total;
                        
                        return (
                          <tr key={inv.id} className="hover:bg-gray-50 transition-colors group">
                            <td className="py-4 font-mono font-bold text-blue-600">{inv.billNumber}</td>
                            <td className="py-4">
                              <div className="font-medium text-gray-900">{inv.billTo || 'N/A'}</div>
                              <div className="text-xs text-gray-500">{inv.gstinNumber}</div>
                            </td>
                            <td className="py-4 text-sm text-gray-600">{inv.dated}</td>
                            <td className="py-4 text-right font-bold text-gray-900">₹{grandTotal.toFixed(2)}</td>
                            <td className="py-4">
                              <div className="flex justify-center gap-2">
                                <button 
                                  onClick={() => handleEdit(inv)}
                                  className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                  title="Edit"
                                >
                                  <Edit size={18} />
                                </button>
                                <button 
                                  onClick={() => {
                                    setInvoice(inv);
                                    setTimeout(handlePrint, 100);
                                  }}
                                  className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                                  title="Print"
                                >
                                  <Printer size={18} />
                                </button>
                                <button 
                                  onClick={() => setDeleteId(inv.id)}
                                  className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                  title="Delete"
                                >
                                  <Trash2 size={18} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
              
              <div className="p-4 bg-gray-50 border-t text-center text-xs text-gray-400">
                Tip: Press <kbd className="px-1 py-0.5 bg-white border rounded shadow-sm font-sans mx-1">Alt + S</kbd> to toggle this register.
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {deleteId && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[60] flex items-center justify-center p-4"
          >
            <motion.div 
              initial={{ scale: 0.9 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.9 }}
              className="bg-white p-6 rounded-2xl shadow-2xl max-w-sm w-full text-center"
            >
              <div className="w-16 h-16 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto mb-4">
                <Trash2 size={32} />
              </div>
              <h3 className="text-xl font-bold mb-2">Delete Invoice?</h3>
              <p className="text-gray-500 mb-6">This action cannot be undone. Are you sure you want to remove this record?</p>
              <div className="flex gap-4">
                <button 
                  onClick={() => setDeleteId(null)}
                  className="flex-1 py-2 bg-gray-100 hover:bg-gray-200 rounded-xl font-semibold transition-colors"
                >
                  Cancel
                </button>
                <button 
                  onClick={handleDelete}
                  className="flex-1 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl font-semibold transition-colors shadow-lg shadow-red-200"
                >
                  Delete
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
}
