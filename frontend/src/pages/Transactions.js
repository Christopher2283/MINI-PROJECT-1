import { useState, useEffect } from "react";
import axios from "axios";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Plus, ArrowRightLeft, Calendar, DollarSign, AlertCircle, CheckCircle } from "lucide-react";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

export default function Transactions({ user }) {
  const [transactions, setTransactions] = useState([]);
  const [books, setBooks] = useState([]);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [borrowDialogOpen, setBorrowDialogOpen] = useState(false);
  const [returnDialogOpen, setReturnDialogOpen] = useState(false);
  const [selectedBook, setSelectedBook] = useState("");
  const [selectedMember, setSelectedMember] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [selectedTransaction, setSelectedTransaction] = useState("");

  const isAdmin = user.role === "admin";

  useEffect(() => {
    fetchTransactions();
    if (isAdmin) {
      fetchBooks();
      fetchMembers();
    }
  }, []);

  const fetchTransactions = async () => {
    try {
      const token = localStorage.getItem("token");
      const response = await axios.get(`${API}/transactions`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setTransactions(response.data);
    } catch (error) {
      toast.error("Failed to load transactions");
    } finally {
      setLoading(false);
    }
  };

  const fetchBooks = async () => {
    try {
      const token = localStorage.getItem("token");
      const response = await axios.get(`${API}/books`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setBooks(response.data.filter(b => b.available_copies > 0));
    } catch (error) {
      console.error("Failed to load books");
    }
  };

  const fetchMembers = async () => {
    try {
      const token = localStorage.getItem("token");
      const response = await axios.get(`${API}/members`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setMembers(response.data);
    } catch (error) {
      console.error("Failed to load members");
    }
  };

  const handleBorrow = async (e) => {
    e.preventDefault();
    const token = localStorage.getItem("token");

    try {
      await axios.post(
        `${API}/transactions/borrow`,
        {
          book_id: selectedBook,
          member_id: selectedMember,
          due_date: new Date(dueDate).toISOString(),
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      toast.success("Book borrowed successfully");
      setBorrowDialogOpen(false);
      resetBorrowForm();
      fetchTransactions();
      fetchBooks();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Failed to borrow book");
    }
  };

  const handleReturn = async (e) => {
    e.preventDefault();
    const token = localStorage.getItem("token");

    try {
      const response = await axios.post(
        `${API}/transactions/return`,
        { transaction_id: selectedTransaction },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      
      const fine = response.data.fine;
      if (fine > 0) {
        toast.success(`Book returned. Fine: $${fine.toFixed(2)}`);
      } else {
        toast.success("Book returned successfully");
      }
      
      setReturnDialogOpen(false);
      setSelectedTransaction("");
      fetchTransactions();
      fetchBooks();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Failed to return book");
    }
  };

  const resetBorrowForm = () => {
    setSelectedBook("");
    setSelectedMember("");
    setDueDate("");
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', { 
      year: 'numeric', 
      month: 'short', 
      day: 'numeric' 
    });
  };

  const getStatusColor = (status) => {
    switch (status) {
      case "borrowed":
        return "bg-blue-100 text-blue-700";
      case "returned":
        return "bg-green-100 text-green-700";
      case "overdue":
        return "bg-red-100 text-red-700";
      default:
        return "bg-gray-100 text-gray-700";
    }
  };

  const activeTransactions = transactions.filter(t => t.status === "borrowed" || t.status === "overdue");

  return (
    <div className="space-y-6" data-testid="transactions-page">
      {/* Header */}
      {isAdmin && (
        <div className="flex justify-between items-center">
          <div className="flex gap-3">
            <Dialog open={borrowDialogOpen} onOpenChange={(open) => { setBorrowDialogOpen(open); if (!open) resetBorrowForm(); }}>
              <DialogTrigger asChild>
                <Button className="bg-primary hover:bg-primary/90" data-testid="borrow-book-button">
                  <Plus className="w-4 h-4 mr-2" strokeWidth={1.5} />
                  Borrow Book
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle className="font-heading text-2xl">Borrow Book</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleBorrow} className="space-y-4 mt-4">
                  <div className="space-y-2">
                    <Label>Select Book</Label>
                    <Select value={selectedBook} onValueChange={setSelectedBook} required>
                      <SelectTrigger data-testid="select-book">
                        <SelectValue placeholder="Choose a book" />
                      </SelectTrigger>
                      <SelectContent>
                        {books.map((book) => (
                          <SelectItem key={book.id} value={book.id}>
                            {book.title} - {book.author} (Available: {book.available_copies})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Select Member</Label>
                    <Select value={selectedMember} onValueChange={setSelectedMember} required>
                      <SelectTrigger data-testid="select-member">
                        <SelectValue placeholder="Choose a member" />
                      </SelectTrigger>
                      <SelectContent>
                        {members.map((member) => (
                          <SelectItem key={member.id} value={member.id}>
                            {member.name} - {member.email}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="due_date">Due Date</Label>
                    <input
                      id="due_date"
                      data-testid="due-date-input"
                      type="date"
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                      min={new Date().toISOString().split('T')[0]}
                      className="w-full p-2 border rounded-md bg-background"
                      required
                    />
                  </div>
                  <div className="flex justify-end gap-3 pt-4">
                    <Button type="button" variant="outline" onClick={() => { setBorrowDialogOpen(false); resetBorrowForm(); }}>
                      Cancel
                    </Button>
                    <Button type="submit" data-testid="confirm-borrow-button" className="bg-primary hover:bg-primary/90">
                      Confirm Borrow
                    </Button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>

            <Dialog open={returnDialogOpen} onOpenChange={setReturnDialogOpen}>
              <DialogTrigger asChild>
                <Button variant="outline" data-testid="return-book-button">
                  <CheckCircle className="w-4 h-4 mr-2" strokeWidth={1.5} />
                  Return Book
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle className="font-heading text-2xl">Return Book</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleReturn} className="space-y-4 mt-4">
                  <div className="space-y-2">
                    <Label>Select Transaction</Label>
                    <Select value={selectedTransaction} onValueChange={setSelectedTransaction} required>
                      <SelectTrigger data-testid="select-transaction">
                        <SelectValue placeholder="Choose a transaction" />
                      </SelectTrigger>
                      <SelectContent>
                        {activeTransactions.map((transaction) => (
                          <SelectItem key={transaction.id} value={transaction.id}>
                            {transaction.book_title} - {transaction.member_name} (Due: {formatDate(transaction.due_date)})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex justify-end gap-3 pt-4">
                    <Button type="button" variant="outline" onClick={() => { setReturnDialogOpen(false); setSelectedTransaction(""); }}>
                      Cancel
                    </Button>
                    <Button type="submit" data-testid="confirm-return-button" className="bg-primary hover:bg-primary/90">
                      Confirm Return
                    </Button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>
          </div>
        </div>
      )}

      {/* Transactions List */}
      {loading ? (
        <div className="text-muted-foreground">Loading transactions...</div>
      ) : transactions.length === 0 ? (
        <Card className="p-12 border shadow-sm text-center">
          <ArrowRightLeft className="w-16 h-16 mx-auto mb-4 text-muted-foreground" strokeWidth={1} />
          <p className="text-muted-foreground">No transactions found</p>
        </Card>
      ) : (
        <div className="space-y-4">
          {transactions.map((transaction) => (
            <Card key={transaction.id} className="p-6 border shadow-sm" data-testid={`transaction-card-${transaction.id}`}>
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-start gap-4">
                    <div className="p-3 rounded-md bg-primary/10">
                      <ArrowRightLeft className="w-6 h-6 text-primary" strokeWidth={1.5} />
                    </div>
                    <div className="flex-1">
                      <h3 className="font-heading text-lg font-semibold tracking-tight mb-1">{transaction.book_title}</h3>
                      <p className="text-sm text-muted-foreground mb-3">{transaction.member_name}</p>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                        <div>
                          <p className="text-xs uppercase tracking-widest text-muted-foreground mb-1">Borrowed</p>
                          <div className="flex items-center gap-1">
                            <Calendar className="w-3 h-3" strokeWidth={1.5} />
                            <span className="font-medium">{formatDate(transaction.borrow_date)}</span>
                          </div>
                        </div>
                        <div>
                          <p className="text-xs uppercase tracking-widest text-muted-foreground mb-1">Due Date</p>
                          <div className="flex items-center gap-1">
                            <Calendar className="w-3 h-3" strokeWidth={1.5} />
                            <span className="font-medium">{formatDate(transaction.due_date)}</span>
                          </div>
                        </div>
                        {transaction.return_date && (
                          <div>
                            <p className="text-xs uppercase tracking-widest text-muted-foreground mb-1">Returned</p>
                            <div className="flex items-center gap-1">
                              <Calendar className="w-3 h-3" strokeWidth={1.5} />
                              <span className="font-medium">{formatDate(transaction.return_date)}</span>
                            </div>
                          </div>
                        )}
                        {transaction.fine > 0 && (
                          <div>
                            <p className="text-xs uppercase tracking-widest text-muted-foreground mb-1">Fine</p>
                            <div className="flex items-center gap-1 text-destructive">
                              <DollarSign className="w-3 h-3" strokeWidth={1.5} />
                              <span className="font-semibold">{transaction.fine.toFixed(2)}</span>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
                <div className="flex flex-col items-end gap-2">
                  <span className={`px-3 py-1 rounded text-xs font-medium uppercase tracking-wider ${getStatusColor(transaction.status)}`}>
                    {transaction.status === "overdue" && <AlertCircle className="w-3 h-3 inline mr-1" strokeWidth={1.5} />}
                    {transaction.status}
                  </span>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
