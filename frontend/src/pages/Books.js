import { useState, useEffect } from "react";
import axios from "axios";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { toast } from "sonner";
import { Plus, Search, Edit, Trash2, BookOpen } from "lucide-react";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

export default function Books({ user }) {
  const [books, setBooks] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingBook, setEditingBook] = useState(null);
  const [formData, setFormData] = useState({
    title: "",
    author: "",
    isbn: "",
    category: "",
    total_copies: 1,
    available_copies: 1,
    publication_year: new Date().getFullYear(),
    description: "",
  });

  useEffect(() => {
    fetchBooks();
  }, [search]);

  const fetchBooks = async () => {
    try {
      const token = localStorage.getItem("token");
      const response = await axios.get(`${API}/books`, {
        params: { search: search || undefined },
        headers: { Authorization: `Bearer ${token}` },
      });
      setBooks(response.data);
    } catch (error) {
      toast.error("Failed to load books");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const token = localStorage.getItem("token");

    try {
      if (editingBook) {
        await axios.put(`${API}/books/${editingBook.id}`, formData, {
          headers: { Authorization: `Bearer ${token}` },
        });
        toast.success("Book updated successfully");
      } else {
        await axios.post(`${API}/books`, formData, {
          headers: { Authorization: `Bearer ${token}` },
        });
        toast.success("Book added successfully");
      }
      setDialogOpen(false);
      resetForm();
      fetchBooks();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Failed to save book");
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this book?")) return;

    try {
      const token = localStorage.getItem("token");
      await axios.delete(`${API}/books/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      toast.success("Book deleted successfully");
      fetchBooks();
    } catch (error) {
      toast.error("Failed to delete book");
    }
  };

  const openEditDialog = (book) => {
    setEditingBook(book);
    setFormData({
      title: book.title,
      author: book.author,
      isbn: book.isbn,
      category: book.category,
      total_copies: book.total_copies,
      available_copies: book.available_copies,
      publication_year: book.publication_year || new Date().getFullYear(),
      description: book.description || "",
    });
    setDialogOpen(true);
  };

  const resetForm = () => {
    setEditingBook(null);
    setFormData({
      title: "",
      author: "",
      isbn: "",
      category: "",
      total_copies: 1,
      available_copies: 1,
      publication_year: new Date().getFullYear(),
      description: "",
    });
  };

  const isAdmin = user.role === "admin";

  return (
    <div className="space-y-6" data-testid="books-page">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" strokeWidth={1.5} />
          <Input
            data-testid="search-books"
            type="text"
            placeholder="Search by title, author, or ISBN..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10 bg-transparent border-b rounded-none border-t-0 border-x-0"
          />
        </div>
        {isAdmin && (
          <Dialog open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) resetForm(); }}>
            <DialogTrigger asChild>
              <Button className="bg-primary hover:bg-primary/90" data-testid="add-book-button">
                <Plus className="w-4 h-4 mr-2" strokeWidth={1.5} />
                Add Book
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle className="font-heading text-2xl">
                  {editingBook ? "Edit Book" : "Add New Book"}
                </DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4 mt-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="title">Title</Label>
                    <Input
                      id="title"
                      data-testid="book-title-input"
                      value={formData.title}
                      onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="author">Author</Label>
                    <Input
                      id="author"
                      data-testid="book-author-input"
                      value={formData.author}
                      onChange={(e) => setFormData({ ...formData, author: e.target.value })}
                      required
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="isbn">ISBN</Label>
                    <Input
                      id="isbn"
                      data-testid="book-isbn-input"
                      value={formData.isbn}
                      onChange={(e) => setFormData({ ...formData, isbn: e.target.value })}
                      className="font-mono"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="category">Category</Label>
                    <Input
                      id="category"
                      data-testid="book-category-input"
                      value={formData.category}
                      onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                      required
                    />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="total_copies">Total Copies</Label>
                    <Input
                      id="total_copies"
                      data-testid="book-total-copies-input"
                      type="number"
                      min="1"
                      value={formData.total_copies}
                      onChange={(e) => setFormData({ ...formData, total_copies: parseInt(e.target.value) })}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="available_copies">Available Copies</Label>
                    <Input
                      id="available_copies"
                      data-testid="book-available-copies-input"
                      type="number"
                      min="0"
                      value={formData.available_copies}
                      onChange={(e) => setFormData({ ...formData, available_copies: parseInt(e.target.value) })}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="publication_year">Year</Label>
                    <Input
                      id="publication_year"
                      data-testid="book-year-input"
                      type="number"
                      min="1800"
                      max={new Date().getFullYear() + 1}
                      value={formData.publication_year}
                      onChange={(e) => setFormData({ ...formData, publication_year: parseInt(e.target.value) })}
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="description">Description</Label>
                  <textarea
                    id="description"
                    data-testid="book-description-input"
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    className="w-full min-h-[100px] p-3 border rounded-md bg-background"
                    placeholder="Brief description of the book..."
                  />
                </div>
                <div className="flex justify-end gap-3 pt-4">
                  <Button type="button" variant="outline" onClick={() => { setDialogOpen(false); resetForm(); }}>
                    Cancel
                  </Button>
                  <Button type="submit" data-testid="save-book-button" className="bg-primary hover:bg-primary/90">
                    {editingBook ? "Update" : "Add"} Book
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {/* Books Grid */}
      {loading ? (
        <div className="text-muted-foreground">Loading books...</div>
      ) : books.length === 0 ? (
        <Card className="p-12 border shadow-sm text-center">
          <BookOpen className="w-16 h-16 mx-auto mb-4 text-muted-foreground" strokeWidth={1} />
          <p className="text-muted-foreground">No books found</p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {books.map((book) => (
            <Card key={book.id} className="border shadow-sm overflow-hidden" data-testid={`book-card-${book.id}`}>
              <div className="h-48 bg-gradient-to-br from-primary/10 to-accent/10 flex items-center justify-center">
                <BookOpen className="w-20 h-20 text-primary/30" strokeWidth={1} />
              </div>
              <div className="p-5 space-y-3">
                <div>
                  <h3 className="font-heading text-lg font-semibold tracking-tight line-clamp-2 mb-1">{book.title}</h3>
                  <p className="text-sm text-muted-foreground">{book.author}</p>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono text-muted-foreground">{book.isbn}</span>
                  <span className="px-2 py-1 bg-muted rounded text-xs font-medium">{book.category}</span>
                </div>
                <div className="flex items-center justify-between text-sm pt-2 border-t">
                  <span className="text-muted-foreground">Available:</span>
                  <span className="font-semibold">{book.available_copies} / {book.total_copies}</span>
                </div>
                {isAdmin && (
                  <div className="flex gap-2 pt-3">
                    <Button
                      size="sm"
                      variant="outline"
                      className="flex-1"
                      onClick={() => openEditDialog(book)}
                      data-testid={`edit-book-${book.id}`}
                    >
                      <Edit className="w-4 h-4 mr-1" strokeWidth={1.5} />
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="text-destructive hover:bg-destructive hover:text-destructive-foreground"
                      onClick={() => handleDelete(book.id)}
                      data-testid={`delete-book-${book.id}`}
                    >
                      <Trash2 className="w-4 h-4" strokeWidth={1.5} />
                    </Button>
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
