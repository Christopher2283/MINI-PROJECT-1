import requests
import sys
import json
from datetime import datetime, timedelta

class LibraryAPITester:
    def __init__(self, base_url="https://booktracker-83.preview.emergentagent.com"):
        self.base_url = base_url
        self.api_url = f"{base_url}/api"
        self.admin_token = None
        self.member_token = None
        self.admin_user = None
        self.member_user = None
        self.tests_run = 0
        self.tests_passed = 0
        self.created_book_id = None
        self.created_member_id = None
        self.created_transaction_id = None

    def run_test(self, name, method, endpoint, expected_status, data=None, token=None):
        """Run a single API test"""
        url = f"{self.api_url}/{endpoint}"
        headers = {'Content-Type': 'application/json'}
        if token:
            headers['Authorization'] = f'Bearer {token}'

        self.tests_run += 1
        print(f"\n🔍 Testing {name}...")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=headers)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=headers)
            elif method == 'DELETE':
                response = requests.delete(url, headers=headers)

            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                print(f"✅ Passed - Status: {response.status_code}")
                try:
                    return success, response.json() if response.content else {}
                except:
                    return success, {}
            else:
                print(f"❌ Failed - Expected {expected_status}, got {response.status_code}")
                try:
                    error_detail = response.json()
                    print(f"   Error: {error_detail}")
                except:
                    print(f"   Response: {response.text}")
                return False, {}

        except Exception as e:
            print(f"❌ Failed - Error: {str(e)}")
            return False, {}

    def test_admin_registration(self):
        """Test admin registration"""
        timestamp = datetime.now().strftime('%H%M%S')
        admin_data = {
            "email": f"admin_{timestamp}@test.com",
            "password": "AdminPass123!",
            "name": f"Admin User {timestamp}",
            "role": "admin"
        }
        
        success, response = self.run_test(
            "Admin Registration",
            "POST",
            "auth/register",
            200,
            data=admin_data
        )
        
        if success and 'access_token' in response:
            self.admin_token = response['access_token']
            self.admin_user = response['user']
            print(f"   Admin registered: {self.admin_user['email']}")
            return True
        return False

    def test_member_registration(self):
        """Test member registration"""
        timestamp = datetime.now().strftime('%H%M%S')
        member_data = {
            "email": f"member_{timestamp}@test.com",
            "password": "MemberPass123!",
            "name": f"Member User {timestamp}",
            "role": "member"
        }
        
        success, response = self.run_test(
            "Member Registration",
            "POST",
            "auth/register",
            200,
            data=member_data
        )
        
        if success and 'access_token' in response:
            self.member_token = response['access_token']
            self.member_user = response['user']
            print(f"   Member registered: {self.member_user['email']}")
            return True
        return False

    def test_admin_login(self):
        """Test admin login"""
        if not self.admin_user:
            return False
            
        login_data = {
            "email": self.admin_user['email'],
            "password": "AdminPass123!"
        }
        
        success, response = self.run_test(
            "Admin Login",
            "POST",
            "auth/login",
            200,
            data=login_data
        )
        
        if success and 'access_token' in response:
            print(f"   Admin logged in successfully")
            return True
        return False

    def test_get_me_admin(self):
        """Test get current user (admin)"""
        success, response = self.run_test(
            "Get Current User (Admin)",
            "GET",
            "auth/me",
            200,
            token=self.admin_token
        )
        
        if success and response.get('role') == 'admin':
            print(f"   Admin user verified: {response['name']}")
            return True
        return False

    def test_get_me_member(self):
        """Test get current user (member)"""
        success, response = self.run_test(
            "Get Current User (Member)",
            "GET",
            "auth/me",
            200,
            token=self.member_token
        )
        
        if success and response.get('role') == 'member':
            print(f"   Member user verified: {response['name']}")
            return True
        return False

    def test_dashboard_stats_admin(self):
        """Test dashboard stats (admin only)"""
        success, response = self.run_test(
            "Dashboard Stats (Admin)",
            "GET",
            "dashboard/stats",
            200,
            token=self.admin_token
        )
        
        if success:
            required_fields = ['total_books', 'total_members', 'active_borrows', 'overdue_books', 'total_fines']
            if all(field in response for field in required_fields):
                print(f"   Stats: Books={response['total_books']}, Members={response['total_members']}")
                return True
        return False

    def test_dashboard_stats_member_forbidden(self):
        """Test dashboard stats forbidden for member"""
        success, response = self.run_test(
            "Dashboard Stats (Member - Should Fail)",
            "GET",
            "dashboard/stats",
            403,
            token=self.member_token
        )
        return success

    def test_create_book(self):
        """Test creating a book (admin only)"""
        book_data = {
            "title": "Test Book for Library",
            "author": "Test Author",
            "isbn": "978-0123456789",
            "category": "Technology",
            "total_copies": 5,
            "available_copies": 5,
            "publication_year": 2023,
            "description": "A test book for the library management system"
        }
        
        success, response = self.run_test(
            "Create Book (Admin)",
            "POST",
            "books",
            200,
            data=book_data,
            token=self.admin_token
        )
        
        if success and 'id' in response:
            self.created_book_id = response['id']
            print(f"   Book created: {response['title']} (ID: {self.created_book_id})")
            return True
        return False

    def test_create_book_member_forbidden(self):
        """Test creating a book forbidden for member"""
        book_data = {
            "title": "Member Test Book",
            "author": "Member Author",
            "isbn": "978-0987654321",
            "category": "Fiction",
            "total_copies": 1,
            "available_copies": 1
        }
        
        success, response = self.run_test(
            "Create Book (Member - Should Fail)",
            "POST",
            "books",
            403,
            data=book_data,
            token=self.member_token
        )
        return success

    def test_get_books_admin(self):
        """Test getting books as admin"""
        success, response = self.run_test(
            "Get Books (Admin)",
            "GET",
            "books",
            200,
            token=self.admin_token
        )
        
        if success and isinstance(response, list):
            print(f"   Found {len(response)} books")
            return True
        return False

    def test_get_books_member(self):
        """Test getting books as member"""
        success, response = self.run_test(
            "Get Books (Member)",
            "GET",
            "books",
            200,
            token=self.member_token
        )
        
        if success and isinstance(response, list):
            print(f"   Member can view {len(response)} books")
            return True
        return False

    def test_search_books(self):
        """Test searching books"""
        success, response = self.run_test(
            "Search Books",
            "GET",
            "books?search=Test",
            200,
            token=self.admin_token
        )
        
        if success and isinstance(response, list):
            print(f"   Search returned {len(response)} books")
            return True
        return False

    def test_update_book(self):
        """Test updating a book"""
        if not self.created_book_id:
            return False
            
        update_data = {
            "title": "Updated Test Book",
            "author": "Updated Author",
            "isbn": "978-0123456789",
            "category": "Updated Technology",
            "total_copies": 6,
            "available_copies": 6,
            "publication_year": 2024,
            "description": "Updated description"
        }
        
        success, response = self.run_test(
            "Update Book",
            "PUT",
            f"books/{self.created_book_id}",
            200,
            data=update_data,
            token=self.admin_token
        )
        
        if success and response.get('title') == 'Updated Test Book':
            print(f"   Book updated successfully")
            return True
        return False

    def test_create_member(self):
        """Test creating a member (admin only)"""
        member_data = {
            "name": "Test Library Member",
            "email": "testmember@library.com",
            "phone": "+1234567890",
            "address": "123 Library Street, Book City, BC 12345"
        }
        
        success, response = self.run_test(
            "Create Member (Admin)",
            "POST",
            "members",
            200,
            data=member_data,
            token=self.admin_token
        )
        
        if success and 'id' in response:
            self.created_member_id = response['id']
            print(f"   Member created: {response['name']} (ID: {self.created_member_id})")
            return True
        return False

    def test_get_members_admin(self):
        """Test getting members as admin"""
        success, response = self.run_test(
            "Get Members (Admin)",
            "GET",
            "members",
            200,
            token=self.admin_token
        )
        
        if success and isinstance(response, list):
            print(f"   Found {len(response)} members")
            return True
        return False

    def test_get_members_member_forbidden(self):
        """Test getting members forbidden for member"""
        success, response = self.run_test(
            "Get Members (Member - Should Fail)",
            "GET",
            "members",
            403,
            token=self.member_token
        )
        return success

    def test_borrow_book(self):
        """Test borrowing a book"""
        if not self.created_book_id or not self.created_member_id:
            return False
            
        due_date = (datetime.now() + timedelta(days=14)).isoformat()
        borrow_data = {
            "book_id": self.created_book_id,
            "member_id": self.created_member_id,
            "due_date": due_date
        }
        
        success, response = self.run_test(
            "Borrow Book",
            "POST",
            "transactions/borrow",
            200,
            data=borrow_data,
            token=self.admin_token
        )
        
        if success and 'id' in response:
            self.created_transaction_id = response['id']
            print(f"   Book borrowed: {response['book_title']} by {response['member_name']}")
            return True
        return False

    def test_get_transactions_admin(self):
        """Test getting transactions as admin"""
        success, response = self.run_test(
            "Get Transactions (Admin)",
            "GET",
            "transactions",
            200,
            token=self.admin_token
        )
        
        if success and isinstance(response, list):
            print(f"   Found {len(response)} transactions")
            return True
        return False

    def test_get_transactions_member(self):
        """Test getting transactions as member (should only see own)"""
        success, response = self.run_test(
            "Get Transactions (Member)",
            "GET",
            "transactions",
            200,
            token=self.member_token
        )
        
        if success and isinstance(response, list):
            print(f"   Member can see {len(response)} transactions")
            return True
        return False

    def test_return_book_with_fine(self):
        """Test returning a book with fine calculation"""
        if not self.created_transaction_id:
            return False
            
        return_data = {
            "transaction_id": self.created_transaction_id
        }
        
        success, response = self.run_test(
            "Return Book",
            "POST",
            "transactions/return",
            200,
            data=return_data,
            token=self.admin_token
        )
        
        if success and 'fine' in response:
            print(f"   Book returned with fine: ${response['fine']}")
            return True
        return False

    def test_delete_book(self):
        """Test deleting a book"""
        if not self.created_book_id:
            return False
            
        success, response = self.run_test(
            "Delete Book",
            "DELETE",
            f"books/{self.created_book_id}",
            200,
            token=self.admin_token
        )
        
        if success:
            print(f"   Book deleted successfully")
            return True
        return False

    def test_delete_member(self):
        """Test deleting a member"""
        if not self.created_member_id:
            return False
            
        success, response = self.run_test(
            "Delete Member",
            "DELETE",
            f"members/{self.created_member_id}",
            200,
            token=self.admin_token
        )
        
        if success:
            print(f"   Member deleted successfully")
            return True
        return False

def main():
    print("🚀 Starting Library Management System API Tests")
    print("=" * 60)
    
    tester = LibraryAPITester()
    
    # Authentication Tests
    print("\n📋 AUTHENTICATION TESTS")
    if not tester.test_admin_registration():
        print("❌ Admin registration failed, stopping tests")
        return 1
    
    if not tester.test_member_registration():
        print("❌ Member registration failed, stopping tests")
        return 1
    
    tester.test_admin_login()
    tester.test_get_me_admin()
    tester.test_get_me_member()
    
    # Role-based Access Tests
    print("\n🔐 ROLE-BASED ACCESS TESTS")
    tester.test_dashboard_stats_admin()
    tester.test_dashboard_stats_member_forbidden()
    
    # Books Tests
    print("\n📚 BOOKS MANAGEMENT TESTS")
    tester.test_create_book()
    tester.test_create_book_member_forbidden()
    tester.test_get_books_admin()
    tester.test_get_books_member()
    tester.test_search_books()
    tester.test_update_book()
    
    # Members Tests
    print("\n👥 MEMBERS MANAGEMENT TESTS")
    tester.test_create_member()
    tester.test_get_members_admin()
    tester.test_get_members_member_forbidden()
    
    # Transactions Tests
    print("\n📋 TRANSACTIONS TESTS")
    tester.test_borrow_book()
    tester.test_get_transactions_admin()
    tester.test_get_transactions_member()
    tester.test_return_book_with_fine()
    
    # Cleanup Tests
    print("\n🧹 CLEANUP TESTS")
    tester.test_delete_book()
    tester.test_delete_member()
    
    # Print Results
    print("\n" + "=" * 60)
    print(f"📊 FINAL RESULTS: {tester.tests_passed}/{tester.tests_run} tests passed")
    
    if tester.tests_passed == tester.tests_run:
        print("🎉 All tests passed!")
        return 0
    else:
        print(f"⚠️  {tester.tests_run - tester.tests_passed} tests failed")
        return 1

if __name__ == "__main__":
    sys.exit(main())