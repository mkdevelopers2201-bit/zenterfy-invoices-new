export interface InvoiceItem {
  id: string;
  srNo: number;
  particulars: string;
  hsn: string;
  qty: number;
  rate: number;
  taxRate: number; // The combined tax rate (e.g., 18%)
  cgstRate: number; // Calculated amount (half of combined)
  sgstRate: number; // Calculated amount (half of combined)
  amount: number; // Base amount (rate * qty)
}

export interface Invoice {
  id: string;
  billTo: string;
  billNumber: string;
  gstinNumber: string;
  dated: string;
  address: string;
  purchaseOrder: string;
  items: InvoiceItem[];
  roundOff: boolean;
  createdAt: number;
}
