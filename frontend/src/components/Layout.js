import { Link, useLocation } from "react-router-dom";
import { BookOpen, LayoutDashboard, BookMarked, Users, ArrowRightLeft, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function Layout({ children, user, onLogout }) {
  const location = useLocation();

  const navigation = [
    { name: "Dashboard", path: "/", icon: LayoutDashboard, adminOnly: true },
    { name: "Books", path: "/books", icon: BookMarked, adminOnly: false },
    { name: "Members", path: "/members", icon: Users, adminOnly: true },
    { name: "Transactions", path: "/transactions", icon: ArrowRightLeft, adminOnly: false },
  ];

  const filteredNav = navigation.filter(item => !item.adminOnly || user.role === "admin");

  return (
    <div className="min-h-screen flex">
      {/* Sidebar */}
      <aside className="w-64 border-r bg-background fixed left-0 top-0 h-full flex flex-col" data-testid="sidebar">
        <div className="p-6 border-b">
          <div className="flex items-center gap-3">
            <BookOpen className="w-8 h-8 text-primary" strokeWidth={1.5} />
            <div>
              <h1 className="font-heading text-xl font-semibold tracking-tight">Library</h1>
              <p className="text-xs text-muted-foreground uppercase tracking-widest">Management</p>
            </div>
          </div>
        </div>

        <nav className="flex-1 p-4 space-y-1">
          {filteredNav.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                data-testid={`nav-${item.name.toLowerCase()}`}
                className={`flex items-center gap-3 px-4 py-3 rounded-md transition-colors ${
                  isActive
                    ? "bg-primary text-primary-foreground"
                    : "hover:bg-muted text-foreground"
                }`}
              >
                <Icon className="w-5 h-5" strokeWidth={1.5} />
                <span className="font-medium text-sm">{item.name}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t">
          <div className="mb-4 p-3 bg-muted rounded-md">
            <p className="text-xs uppercase tracking-widest text-muted-foreground mb-1">Signed in as</p>
            <p className="text-sm font-medium">{user.name}</p>
            <p className="text-xs text-muted-foreground">{user.email}</p>
            <p className="text-xs font-mono mt-1 text-primary capitalize">{user.role}</p>
          </div>
          <Button
            variant="outline"
            className="w-full"
            onClick={onLogout}
            data-testid="logout-button"
          >
            <LogOut className="w-4 h-4 mr-2" strokeWidth={1.5} />
            Sign Out
          </Button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 ml-64">
        <header className="sticky top-0 backdrop-blur-md bg-background/80 border-b px-8 py-4 z-10">
          <h2 className="font-heading text-2xl font-semibold tracking-tight" data-testid="page-title">
            {filteredNav.find(item => item.path === location.pathname)?.name || "Library Management"}
          </h2>
        </header>
        <div className="p-8">{children}</div>
      </main>
    </div>
  );
}
