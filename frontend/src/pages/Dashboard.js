import { useState, useEffect } from "react";
import axios from "axios";
import { Card } from "@/components/ui/card";
import { BookMarked, Users, ArrowRightLeft, AlertCircle, DollarSign } from "lucide-react";
import { toast } from "sonner";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchStats();
  }, []);

  const fetchStats = async () => {
    try {
      const token = localStorage.getItem("token");
      const response = await axios.get(`${API}/dashboard/stats`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setStats(response.data);
    } catch (error) {
      toast.error("Failed to load dashboard stats");
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <div className="text-muted-foreground">Loading dashboard...</div>;
  }

  const statCards = [
    {
      label: "Total Books",
      value: stats?.total_books || 0,
      icon: BookMarked,
      color: "text-primary",
    },
    {
      label: "Total Members",
      value: stats?.total_members || 0,
      icon: Users,
      color: "text-accent",
    },
    {
      label: "Active Borrows",
      value: stats?.active_borrows || 0,
      icon: ArrowRightLeft,
      color: "text-blue-600",
    },
    {
      label: "Overdue Books",
      value: stats?.overdue_books || 0,
      icon: AlertCircle,
      color: "text-destructive",
    },
    {
      label: "Total Fines",
      value: `$${stats?.total_fines?.toFixed(2) || "0.00"}`,
      icon: DollarSign,
      color: "text-green-600",
    },
  ];

  return (
    <div className="space-y-8" data-testid="dashboard">
      {/* Hero Banner */}
      <div className="relative h-48 rounded-md overflow-hidden">
        <img
          src="https://images.unsplash.com/photo-1762985900549-09844bfdff21?crop=entropy&cs=srgb&fm=jpg&q=85"
          alt="Library Banner"
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-primary/90 to-primary/60 flex items-center px-12">
          <div className="text-white">
            <h1 className="font-heading text-4xl font-bold tracking-tight mb-2">Welcome to Your Library</h1>
            <p className="text-lg text-white/90 leading-relaxed">Manage your collection with precision and elegance</p>
          </div>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-6">
        {statCards.map((stat, index) => {
          const Icon = stat.icon;
          return (
            <Card key={index} className="p-6 border shadow-sm" data-testid={`stat-${stat.label.toLowerCase().replace(/\s+/g, '-')}`}>
              <div className="flex items-start justify-between mb-4">
                <div className={`p-3 rounded-md bg-muted ${stat.color}`}>
                  <Icon className="w-6 h-6" strokeWidth={1.5} />
                </div>
              </div>
              <div>
                <p className="text-xs uppercase tracking-widest text-muted-foreground mb-2">{stat.label}</p>
                <p className="text-4xl font-semibold tracking-tight">{stat.value}</p>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Quick Info */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-8 border shadow-sm">
          <h3 className="font-heading text-xl font-semibold tracking-tight mb-4">System Overview</h3>
          <div className="space-y-4 text-sm leading-relaxed">
            <div className="flex justify-between py-2 border-b">
              <span className="text-muted-foreground">Books in Circulation</span>
              <span className="font-semibold">{stats?.active_borrows || 0}</span>
            </div>
            <div className="flex justify-between py-2 border-b">
              <span className="text-muted-foreground">Available for Borrow</span>
              <span className="font-semibold">{(stats?.total_books || 0) - (stats?.active_borrows || 0)}</span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-muted-foreground">Pending Returns</span>
              <span className="font-semibold text-accent">{stats?.overdue_books || 0}</span>
            </div>
          </div>
        </Card>

        <Card className="p-8 border shadow-sm">
          <h3 className="font-heading text-xl font-semibold tracking-tight mb-4">Financial Summary</h3>
          <div className="space-y-4 text-sm leading-relaxed">
            <div className="flex justify-between py-2 border-b">
              <span className="text-muted-foreground">Total Fines Collected</span>
              <span className="font-semibold text-green-600">${stats?.total_fines?.toFixed(2) || "0.00"}</span>
            </div>
            <div className="flex justify-between py-2 border-b">
              <span className="text-muted-foreground">Fine Rate</span>
              <span className="font-semibold">$1.00 / day</span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-muted-foreground">Active Members</span>
              <span className="font-semibold">{stats?.total_members || 0}</span>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
