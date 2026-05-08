import React, { useState, useEffect } from 'react';
import {
  TrendingUp,
  BarChart3,
  Download,
  Trash2,
  Calendar,
  Package,
  DollarSign,
  Flame,
  FileText,
  FileSpreadsheet,
  Table2,
} from 'lucide-react';
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { analyticsAPI } from '../../services/api';
import { useCurrency } from '../../contexts/CurrencyContext';
import LoadingSpinner from '../../components/UI/LoadingSpinner';
import toast from 'react-hot-toast';

const Analytics = () => {
  const { formatPrice } = useCurrency();
  const [salesData, setSalesData] = useState({
    summary: { total_orders: 0, total_revenue: 0, avg_order_value: 0, total_calories: 0 },
    daily_sales: [],
  });
  const [topProducts, setTopProducts] = useState([]);
  const [reports, setReports] = useState([]);
  const [period, setPeriod] = useState('monthly');
  const [loading, setLoading] = useState(true);
  const [showGenerateModal, setShowGenerateModal] = useState(false);

  useEffect(() => {
    fetchAnalyticsData();
    fetchReports();
  }, [period]);

  const fetchAnalyticsData = async () => {
    try {
      const [salesResponse, topProductsResponse] = await Promise.all([
        analyticsAPI.getSalesAnalytics({ period }),
        analyticsAPI.getTopProducts({ period, limit: 10 }),
      ]);
      setSalesData(salesResponse.data);
      setTopProducts(topProductsResponse.data.top_products || []);
    } catch (error) {
      toast.error('Failed to load analytics data');
    } finally {
      setLoading(false);
    }
  };

  const fetchReports = async () => {
    try {
      const response = await analyticsAPI.getReports({ limit: 10 });
      setReports(response.data.reports || []);
    } catch (error) {
      console.error('Failed to fetch reports:', error);
    }
  };

  const getTopProductsArray = (report) => {
    if (!report.top_products) return [];
    return typeof report.top_products === 'string'
      ? JSON.parse(report.top_products)
      : report.top_products;
  };

  const downloadCSV = (report) => {
    const topProds = getTopProductsArray(report);
    const rows = [
      ['Report Type', 'Date', 'Total Orders', 'Total Revenue', 'Total Calories'],
      [report.report_type, report.report_date, report.total_orders, report.total_revenue, report.total_calories],
    ];
    if (topProds.length > 0) {
      rows.push([]);
      rows.push(['Top Products']);
      rows.push(['Product', 'Revenue', 'Count']);
      topProds.forEach((p) => rows.push([p.product_name, p.revenue, p.count]));
    }
    const csv = rows.map((r) => r.map((v) => `"${v}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `report_${report.report_type}_${report.report_date}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadExcel = (report) => {
    const XLSX = require('xlsx');
    const topProds = getTopProductsArray(report);

    const wb = XLSX.utils.book_new();

    const summarySheet = XLSX.utils.json_to_sheet([{
      'Report Type': report.report_type,
      'Date': report.report_date,
      'Total Orders': report.total_orders,
      'Total Revenue': parseFloat(report.total_revenue),
      'Total Calories': parseFloat(report.total_calories),
    }]);
    XLSX.utils.book_append_sheet(wb, summarySheet, 'Summary');

    if (topProds.length > 0) {
      const productsSheet = XLSX.utils.json_to_sheet(
        topProds.map((p) => ({ Product: p.product_name, Revenue: parseFloat(p.revenue), Count: p.count }))
      );
      XLSX.utils.book_append_sheet(wb, productsSheet, 'Top Products');
    }

    XLSX.writeFile(wb, `report_${report.report_type}_${report.report_date}.xlsx`);
  };

  const downloadPDF = (report) => {
    const { jsPDF } = require('jspdf');
    const autoTable = require('jspdf-autotable').default;
    const topProds = getTopProductsArray(report);

    const doc = new jsPDF();

    doc.setFontSize(18);
    doc.setTextColor(31, 41, 55);
    doc.text('Sales Report', 14, 20);

    doc.setFontSize(11);
    doc.setTextColor(75, 85, 99);
    const lines = [
      [`Type:`, report.report_type.charAt(0).toUpperCase() + report.report_type.slice(1)],
      [`Date:`, report.report_date],
      [`Total Orders:`, String(report.total_orders)],
      [`Total Revenue:`, formatPrice(report.total_revenue)],
      [`Total Calories:`, `${parseFloat(report.total_calories).toFixed(0)} cal`],
    ];
    lines.forEach(([label, value], i) => {
      const y = 34 + i * 8;
      doc.setFont(undefined, 'bold');
      doc.text(label, 14, y);
      doc.setFont(undefined, 'normal');
      doc.text(value, 50, y);
    });

    if (topProds.length > 0) {
      doc.setFontSize(13);
      doc.setFont(undefined, 'bold');
      doc.setTextColor(31, 41, 55);
      doc.text('Top Products', 14, 82);

      autoTable(doc, {
        startY: 87,
        head: [['#', 'Product', 'Revenue', 'Count']],
        body: topProds.map((p, i) => [
          i + 1,
          p.product_name,
          formatPrice(p.revenue),
          p.count,
        ]),
        headStyles: { fillColor: [79, 70, 229], textColor: 255, fontStyle: 'bold' },
        alternateRowStyles: { fillColor: [243, 244, 246] },
        styles: { fontSize: 10 },
      });
    }

    doc.save(`report_${report.report_type}_${report.report_date}.pdf`);
  };

  const deleteReport = async (id) => {
    if (!window.confirm('Delete this report?')) return;
    try {
      await analyticsAPI.deleteReport(id);
      toast.success('Report deleted');
      fetchReports();
    } catch (error) {
      toast.error('Failed to delete report');
    }
  };

  const generateReport = async (reportType) => {
    try {
      await analyticsAPI.generateReport({
        report_type: reportType,
        report_date: new Date().toISOString().split('T')[0],
      });
      toast.success(`${reportType} report generated successfully`);
      setShowGenerateModal(false);
      fetchReports();
    } catch (error) {
      toast.error('Failed to generate report');
    }
  };

  const formatDate = (dateString) => new Date(dateString).toLocaleDateString();

  const StatCard = ({ title, value, icon: Icon, color = 'blue' }) => (
    <div className="bg-white rounded-xl shadow-sm p-4 flex items-center gap-4">
      <div className={`w-12 h-12 rounded-xl bg-${color}-50 flex items-center justify-center flex-shrink-0`}>
        <Icon className={`w-6 h-6 text-${color}-600`} />
      </div>
      <div className="min-w-0">
        <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">{title}</p>
        <p className="text-xl font-bold text-gray-900 truncate">{value}</p>
      </div>
    </div>
  );

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="large" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4" style={{ height: 'calc(100vh - 96px)' }}>

      {/* ── Header ── */}
      <div className="flex items-center justify-between flex-shrink-0">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Analytics</h1>
          <p className="text-sm text-gray-500">Business insights and performance metrics</p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            className="input"
          >
            <option value="daily">Today</option>
            <option value="weekly">This Week</option>
            <option value="monthly">This Month</option>
            <option value="yearly">This Year</option>
          </select>
          <button onClick={() => setShowGenerateModal(true)} className="btn-primary">
            <Download className="w-4 h-4 mr-2" />
            Generate Report
          </button>
        </div>
      </div>

      {/* ── Stat Cards ── */}
      <div className="grid grid-cols-4 gap-4 flex-shrink-0">
        <StatCard title="Total Orders" value={salesData.summary.total_orders.toLocaleString()} icon={Package} color="blue" />
        <StatCard title="Total Revenue" value={formatPrice(salesData.summary.total_revenue)} icon={DollarSign} color="green" />
        <StatCard title="Avg Order Value" value={formatPrice(salesData.summary.avg_order_value)} icon={TrendingUp} color="purple" />
        <StatCard title="Total Calories" value={`${Math.round(salesData.summary.total_calories).toLocaleString()} cal`} icon={Flame} color="orange" />
      </div>

      {/* ── Main area ── */}
      <div className="flex gap-4 flex-1 min-h-0">

        {/* Left column: chart + top products */}
        <div className="flex flex-col gap-4 flex-1 min-h-0">

          {/* Sales Trend */}
          <div className="bg-white rounded-xl shadow-sm p-5 flex-shrink-0" style={{ height: '240px' }}>
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-semibold text-gray-900">Sales Trend</h2>
              <BarChart3 className="w-4 h-4 text-gray-400" />
            </div>
            {salesData.daily_sales.length > 0 ? (
              <div style={{ height: '170px' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={salesData.daily_sales.map(d => ({
                    ...d,
                    label: new Date(d.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
                    revenue: parseFloat(d.revenue) || 0,
                    orders: d.orders || 0,
                  }))}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                    <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                    <YAxis yAxisId="left" tick={{ fontSize: 10 }} width={30} />
                    <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 10 }} width={40} />
                    <Tooltip formatter={(value, name) => name === 'Revenue' ? formatPrice(value) : value} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar yAxisId="left" dataKey="orders" name="Orders" fill="#93c5fd" radius={[3, 3, 0, 0]} />
                    <Line yAxisId="right" type="monotone" dataKey="revenue" name="Revenue" stroke="#22c55e" strokeWidth={2} dot={{ r: 2 }} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="flex items-center justify-center h-32 text-gray-300">
                <div className="text-center">
                  <BarChart3 className="w-8 h-8 mx-auto mb-1" />
                  <p className="text-xs text-gray-400">No sales data for this period</p>
                </div>
              </div>
            )}
          </div>

          {/* Top Products */}
          <div className="bg-white rounded-xl shadow-sm p-5 flex flex-col flex-1 min-h-0">
            <div className="flex items-center justify-between mb-4 flex-shrink-0">
              <h2 className="font-semibold text-gray-900">Top Products</h2>
              <Package className="w-4 h-4 text-gray-400" />
            </div>
            <div className="overflow-y-auto flex-1 min-h-0 -mr-2 pr-2">
              {topProducts.length > 0 ? (
                <div className="space-y-1">
                  {topProducts.map((product, index) => (
                    <div key={product.product_id} className="flex items-center justify-between py-2 px-1 rounded-lg hover:bg-gray-50">
                      <div className="flex items-center gap-3">
                        <span className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold flex-shrink-0 ${
                          index === 0 ? 'bg-yellow-100 text-yellow-700' :
                          index === 1 ? 'bg-gray-100 text-gray-600' :
                          index === 2 ? 'bg-orange-100 text-orange-600' :
                          'bg-gray-50 text-gray-500'
                        }`}>
                          {index + 1}
                        </span>
                        <div>
                          <p className="text-sm font-medium text-gray-900">{product.Product?.name || 'Unknown'}</p>
                          <p className="text-xs text-gray-400">{product.dataValues?.order_count || 0} orders</p>
                        </div>
                      </div>
                      <span className="text-sm font-semibold text-gray-900">
                        {formatPrice(product.dataValues?.total_revenue || 0)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex items-center justify-center h-full text-gray-400">
                  <p className="text-sm">No sales data for selected period</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right column: Recent Reports */}
        <div className="bg-white rounded-xl shadow-sm p-5 flex flex-col min-h-0" style={{ width: '380px', flexShrink: 0 }}>
          <div className="flex items-center justify-between mb-4 flex-shrink-0">
            <div>
              <h2 className="font-semibold text-gray-900">Recent Reports</h2>
              <p className="text-xs text-gray-400 mt-0.5">{reports.length} report{reports.length !== 1 ? 's' : ''} available</p>
            </div>
            <Calendar className="w-4 h-4 text-gray-400" />
          </div>

          {reports.length > 0 ? (
            <div className="flex-1 overflow-y-auto min-h-0 -mr-2 pr-2 space-y-3">
              {reports.map((report) => (
                <div key={report.id} className="border border-gray-100 rounded-xl p-4 hover:border-gray-200 hover:shadow-sm transition-all">
                  {/* Report header */}
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <span className={`inline-flex px-2.5 py-1 text-xs font-semibold rounded-lg ${
                        report.report_type === 'daily'   ? 'bg-blue-100 text-blue-700' :
                        report.report_type === 'weekly'  ? 'bg-green-100 text-green-700' :
                                                           'bg-purple-100 text-purple-700'
                      }`}>
                        {report.report_type.charAt(0).toUpperCase() + report.report_type.slice(1)}
                      </span>
                      <span className="text-xs text-gray-400">{formatDate(report.report_date)}</span>
                    </div>
                    <button
                      onClick={() => deleteReport(report.id)}
                      className="w-7 h-7 flex items-center justify-center text-gray-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                      title="Delete"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Stats row */}
                  <div className="flex items-center gap-4 mb-3">
                    <div>
                      <p className="text-xs text-gray-400">Orders</p>
                      <p className="text-sm font-semibold text-gray-900">{report.total_orders.toLocaleString()}</p>
                    </div>
                    <div className="w-px h-8 bg-gray-100" />
                    <div>
                      <p className="text-xs text-gray-400">Revenue</p>
                      <p className="text-sm font-semibold text-gray-900">{formatPrice(report.total_revenue)}</p>
                    </div>
                  </div>

                  {/* Export buttons — inline, no dropdown */}
                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      onClick={() => downloadPDF(report)}
                      className="flex items-center justify-center gap-1.5 py-2 text-xs font-semibold bg-red-50 text-red-700 rounded-lg hover:bg-red-100 transition-colors"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      PDF
                    </button>
                    <button
                      onClick={() => downloadCSV(report)}
                      className="flex items-center justify-center gap-1.5 py-2 text-xs font-semibold bg-green-50 text-green-700 rounded-lg hover:bg-green-100 transition-colors"
                    >
                      <Table2 className="w-3.5 h-3.5" />
                      CSV
                    </button>
                    <button
                      onClick={() => downloadExcel(report)}
                      className="flex items-center justify-center gap-1.5 py-2 text-xs font-semibold bg-emerald-50 text-emerald-700 rounded-lg hover:bg-emerald-100 transition-colors"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5" />
                      Excel
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center gap-3">
              <div className="w-16 h-16 bg-gray-50 rounded-2xl flex items-center justify-center">
                <Calendar className="w-8 h-8 text-gray-300" />
              </div>
              <div className="text-center">
                <p className="text-sm font-medium text-gray-900">No reports yet</p>
                <p className="text-xs text-gray-400 mt-1">Generate your first report to get started</p>
              </div>
              <button onClick={() => setShowGenerateModal(true)} className="btn-primary text-sm">
                Generate Report
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ── Generate Report Modal ── */}
      {showGenerateModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden">
            <div className="px-6 py-5 border-b border-gray-100">
              <h2 className="text-lg font-bold text-gray-900">Generate Report</h2>
              <p className="text-sm text-gray-500 mt-0.5">Choose the report period</p>
            </div>
            <div className="p-6 space-y-3">
              {[
                { type: 'daily',   label: 'Daily Report',   sub: "Today's sales summary",               icon: '📅', bg: 'hover:bg-blue-50   hover:border-blue-200' },
                { type: 'weekly',  label: 'Weekly Report',  sub: "This week's performance",             icon: '📊', bg: 'hover:bg-green-50  hover:border-green-200' },
                { type: 'monthly', label: 'Monthly Report', sub: "This month's comprehensive analysis", icon: '📈', bg: 'hover:bg-purple-50 hover:border-purple-200' },
              ].map(({ type, label, sub, icon, bg }) => (
                <button
                  key={type}
                  onClick={() => generateReport(type)}
                  className={`w-full flex items-center gap-4 p-4 rounded-xl border border-gray-100 text-left transition-all ${bg}`}
                >
                  <span className="text-2xl">{icon}</span>
                  <div>
                    <p className="font-semibold text-gray-900">{label}</p>
                    <p className="text-xs text-gray-500 mt-0.5">{sub}</p>
                  </div>
                </button>
              ))}
            </div>
            <div className="px-6 py-4 bg-gray-50 border-t border-gray-100 flex justify-end">
              <button onClick={() => setShowGenerateModal(false)} className="btn-secondary">
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Analytics;
