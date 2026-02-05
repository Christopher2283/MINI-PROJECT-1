from fastapi import FastAPI, APIRouter, HTTPException, Depends, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict, EmailStr
from typing import List, Optional
from datetime import datetime, timezone, timedelta
from passlib.context import CryptContext
import jwt
from bson import ObjectId

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Security
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
security = HTTPBearer()
SECRET_KEY = os.environ.get('JWT_SECRET_KEY', 'library-secret-key-change-in-production')
ALGORITHM = "HS256"

# Create the main app
app = FastAPI()
api_router = APIRouter(prefix="/api")

# ============ Models ============
class UserCreate(BaseModel):
    email: EmailStr
    password: str
    name: str
    role: str = "member"  # admin or member

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class User(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    email: str
    name: str
    role: str
    created_at: str

class BookCreate(BaseModel):
    title: str
    author: str
    isbn: str
    category: str
    total_copies: int
    available_copies: int
    publication_year: Optional[int] = None
    description: Optional[str] = ""

class Book(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    title: str
    author: str
    isbn: str
    category: str
    total_copies: int
    available_copies: int
    publication_year: Optional[int] = None
    description: Optional[str] = ""
    created_at: str

class MemberCreate(BaseModel):
    name: str
    email: EmailStr
    phone: str
    address: str

class Member(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    name: str
    email: str
    phone: str
    address: str
    membership_date: str
    active: bool = True

class TransactionCreate(BaseModel):
    book_id: str
    member_id: str
    due_date: str

class TransactionReturn(BaseModel):
    transaction_id: str

class Transaction(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    book_id: str
    book_title: str
    member_id: str
    member_name: str
    borrow_date: str
    due_date: str
    return_date: Optional[str] = None
    fine: float = 0.0
    status: str  # borrowed, returned, overdue

class DashboardStats(BaseModel):
    total_books: int
    total_members: int
    active_borrows: int
    overdue_books: int
    total_fines: float

class TokenResponse(BaseModel):
    access_token: str
    token_type: str
    user: User

# ============ Helper Functions ============
def hash_password(password: str) -> str:
    return pwd_context.hash(password)

def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)

def create_access_token(data: dict) -> str:
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + timedelta(days=7)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)) -> dict:
    try:
        token = credentials.credentials
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id = payload.get("sub")
        if user_id is None:
            raise HTTPException(status_code=401, detail="Invalid token")
        
        user = await db.users.find_one({"id": user_id}, {"_id": 0})
        if user is None:
            raise HTTPException(status_code=401, detail="User not found")
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.JWTError:
        raise HTTPException(status_code=401, detail="Invalid token")

async def require_admin(current_user: dict = Depends(get_current_user)) -> dict:
    if current_user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    return current_user

def generate_id() -> str:
    return str(ObjectId())

# ============ Auth Routes ============
@api_router.post("/auth/register", response_model=TokenResponse)
async def register(user_data: UserCreate):
    # Check if user exists
    existing = await db.users.find_one({"email": user_data.email}, {"_id": 0})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    # Create user
    user_id = generate_id()
    user_doc = {
        "id": user_id,
        "email": user_data.email,
        "password": hash_password(user_data.password),
        "name": user_data.name,
        "role": user_data.role,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.users.insert_one(user_doc)
    
    # Create token
    token = create_access_token({"sub": user_id, "role": user_data.role})
    
    user_response = User(
        id=user_id,
        email=user_data.email,
        name=user_data.name,
        role=user_data.role,
        created_at=user_doc["created_at"]
    )
    
    return TokenResponse(access_token=token, token_type="bearer", user=user_response)

@api_router.post("/auth/login", response_model=TokenResponse)
async def login(credentials: UserLogin):
    user = await db.users.find_one({"email": credentials.email}, {"_id": 0})
    if not user or not verify_password(credentials.password, user["password"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    
    token = create_access_token({"sub": user["id"], "role": user["role"]})
    
    user_response = User(
        id=user["id"],
        email=user["email"],
        name=user["name"],
        role=user["role"],
        created_at=user["created_at"]
    )
    
    return TokenResponse(access_token=token, token_type="bearer", user=user_response)

@api_router.get("/auth/me", response_model=User)
async def get_me(current_user: dict = Depends(get_current_user)):
    return User(**current_user)

# ============ Book Routes ============
@api_router.get("/books", response_model=List[Book])
async def get_books(search: Optional[str] = None, current_user: dict = Depends(get_current_user)):
    query = {}
    if search:
        query = {
            "$or": [
                {"title": {"$regex": search, "$options": "i"}},
                {"author": {"$regex": search, "$options": "i"}},
                {"isbn": {"$regex": search, "$options": "i"}}
            ]
        }
    
    books = await db.books.find(query, {"_id": 0}).to_list(1000)
    return [Book(**book) for book in books]

@api_router.get("/books/{book_id}", response_model=Book)
async def get_book(book_id: str, current_user: dict = Depends(get_current_user)):
    book = await db.books.find_one({"id": book_id}, {"_id": 0})
    if not book:
        raise HTTPException(status_code=404, detail="Book not found")
    return Book(**book)

@api_router.post("/books", response_model=Book)
async def create_book(book_data: BookCreate, current_user: dict = Depends(require_admin)):
    book_id = generate_id()
    book_doc = {
        "id": book_id,
        **book_data.model_dump(),
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.books.insert_one(book_doc)
    return Book(**book_doc)

@api_router.put("/books/{book_id}", response_model=Book)
async def update_book(book_id: str, book_data: BookCreate, current_user: dict = Depends(require_admin)):
    result = await db.books.update_one(
        {"id": book_id},
        {"$set": book_data.model_dump()}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Book not found")
    
    book = await db.books.find_one({"id": book_id}, {"_id": 0})
    return Book(**book)

@api_router.delete("/books/{book_id}")
async def delete_book(book_id: str, current_user: dict = Depends(require_admin)):
    result = await db.books.delete_one({"id": book_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Book not found")
    return {"message": "Book deleted successfully"}

# ============ Member Routes ============
@api_router.get("/members", response_model=List[Member])
async def get_members(search: Optional[str] = None, current_user: dict = Depends(require_admin)):
    query = {}
    if search:
        query = {
            "$or": [
                {"name": {"$regex": search, "$options": "i"}},
                {"email": {"$regex": search, "$options": "i"}},
                {"phone": {"$regex": search, "$options": "i"}}
            ]
        }
    
    members = await db.members.find(query, {"_id": 0}).to_list(1000)
    return [Member(**member) for member in members]

@api_router.post("/members", response_model=Member)
async def create_member(member_data: MemberCreate, current_user: dict = Depends(require_admin)):
    member_id = generate_id()
    member_doc = {
        "id": member_id,
        **member_data.model_dump(),
        "membership_date": datetime.now(timezone.utc).isoformat(),
        "active": True
    }
    
    await db.members.insert_one(member_doc)
    return Member(**member_doc)

@api_router.put("/members/{member_id}", response_model=Member)
async def update_member(member_id: str, member_data: MemberCreate, current_user: dict = Depends(require_admin)):
    result = await db.members.update_one(
        {"id": member_id},
        {"$set": member_data.model_dump()}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Member not found")
    
    member = await db.members.find_one({"id": member_id}, {"_id": 0})
    return Member(**member)

@api_router.delete("/members/{member_id}")
async def delete_member(member_id: str, current_user: dict = Depends(require_admin)):
    result = await db.members.delete_one({"id": member_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Member not found")
    return {"message": "Member deleted successfully"}

# ============ Transaction Routes ============
@api_router.post("/transactions/borrow", response_model=Transaction)
async def borrow_book(transaction_data: TransactionCreate, current_user: dict = Depends(require_admin)):
    # Check book availability
    book = await db.books.find_one({"id": transaction_data.book_id}, {"_id": 0})
    if not book:
        raise HTTPException(status_code=404, detail="Book not found")
    
    if book["available_copies"] <= 0:
        raise HTTPException(status_code=400, detail="No copies available")
    
    # Check member exists
    member = await db.members.find_one({"id": transaction_data.member_id}, {"_id": 0})
    if not member:
        raise HTTPException(status_code=404, detail="Member not found")
    
    # Create transaction
    transaction_id = generate_id()
    transaction_doc = {
        "id": transaction_id,
        "book_id": transaction_data.book_id,
        "book_title": book["title"],
        "member_id": transaction_data.member_id,
        "member_name": member["name"],
        "borrow_date": datetime.now(timezone.utc).isoformat(),
        "due_date": transaction_data.due_date,
        "return_date": None,
        "fine": 0.0,
        "status": "borrowed"
    }
    
    await db.transactions.insert_one(transaction_doc)
    
    # Update book availability
    await db.books.update_one(
        {"id": transaction_data.book_id},
        {"$inc": {"available_copies": -1}}
    )
    
    return Transaction(**transaction_doc)

@api_router.post("/transactions/return", response_model=Transaction)
async def return_book(return_data: TransactionReturn, current_user: dict = Depends(require_admin)):
    transaction = await db.transactions.find_one({"id": return_data.transaction_id}, {"_id": 0})
    if not transaction:
        raise HTTPException(status_code=404, detail="Transaction not found")
    
    if transaction["status"] == "returned":
        raise HTTPException(status_code=400, detail="Book already returned")
    
    # Calculate fine
    return_date = datetime.now(timezone.utc)
    due_date = datetime.fromisoformat(transaction["due_date"])
    # Ensure due_date is timezone-aware
    if due_date.tzinfo is None:
        due_date = due_date.replace(tzinfo=timezone.utc)
    fine = 0.0
    
    if return_date > due_date:
        days_overdue = (return_date - due_date).days
        fine = days_overdue * 1.0  # $1 per day
    
    # Update transaction
    await db.transactions.update_one(
        {"id": return_data.transaction_id},
        {"$set": {
            "return_date": return_date.isoformat(),
            "fine": fine,
            "status": "returned"
        }}
    )
    
    # Update book availability
    await db.books.update_one(
        {"id": transaction["book_id"]},
        {"$inc": {"available_copies": 1}}
    )
    
    transaction["return_date"] = return_date.isoformat()
    transaction["fine"] = fine
    transaction["status"] = "returned"
    
    return Transaction(**transaction)

@api_router.get("/transactions", response_model=List[Transaction])
async def get_transactions(status: Optional[str] = None, current_user: dict = Depends(get_current_user)):
    query = {}
    
    # Members can only see their own transactions
    if current_user["role"] == "member":
        # Find member by email
        member = await db.members.find_one({"email": current_user["email"]}, {"_id": 0})
        if member:
            query["member_id"] = member["id"]
        else:
            return []
    
    if status:
        query["status"] = status
    
    transactions = await db.transactions.find(query, {"_id": 0}).sort("borrow_date", -1).to_list(1000)
    
    # Update overdue status
    now = datetime.now(timezone.utc)
    for transaction in transactions:
        if transaction["status"] == "borrowed":
            due_date = datetime.fromisoformat(transaction["due_date"])
            # Ensure due_date is timezone-aware
            if due_date.tzinfo is None:
                due_date = due_date.replace(tzinfo=timezone.utc)
            if now > due_date:
                transaction["status"] = "overdue"
    
    return [Transaction(**transaction) for transaction in transactions]

# ============ Dashboard Routes ============
@api_router.get("/dashboard/stats", response_model=DashboardStats)
async def get_dashboard_stats(current_user: dict = Depends(require_admin)):
    total_books = await db.books.count_documents({})
    total_members = await db.members.count_documents({})
    active_borrows = await db.transactions.count_documents({"status": "borrowed"})
    
    # Count overdue
    all_borrowed = await db.transactions.find({"status": "borrowed"}, {"_id": 0}).to_list(1000)
    now = datetime.now(timezone.utc)
    overdue_count = 0
    
    for transaction in all_borrowed:
        due_date = datetime.fromisoformat(transaction["due_date"])
        # Ensure due_date is timezone-aware
        if due_date.tzinfo is None:
            due_date = due_date.replace(tzinfo=timezone.utc)
        if now > due_date:
            overdue_count += 1
    
    # Calculate total fines
    all_transactions = await db.transactions.find({}, {"_id": 0}).to_list(10000)
    total_fines = sum(t.get("fine", 0.0) for t in all_transactions)
    
    return DashboardStats(
        total_books=total_books,
        total_members=total_members,
        active_borrows=active_borrows,
        overdue_books=overdue_count,
        total_fines=total_fines
    )

# Include router
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
