/**
 * CashFlow - IndexedDB Database Layer
 * Provides CRUD operations for all application data stores.
 * @module db
 */

const DB_NAME = 'cashflow_db';
const DB_VERSION = 1;

/** @type {IDBDatabase|null} */
let dbInstance = null;

/**
 * Initialize the database and create object stores if needed.
 * @returns {Promise<IDBDatabase>}
 */
export async function initDB() {
  if (dbInstance) return dbInstance;

  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = event.target.result;

      // Transactions store
      if (!db.objectStoreNames.contains('transactions')) {
        const txnStore = db.createObjectStore('transactions', { keyPath: 'id' });
        txnStore.createIndex('by_date', 'date', { unique: false });
        txnStore.createIndex('by_type', 'type', { unique: false });
        txnStore.createIndex('by_category', 'category', { unique: false });
        txnStore.createIndex('by_account', 'accountId', { unique: false });
        txnStore.createIndex('by_month', 'month', { unique: false });
      }

      // Accounts store
      if (!db.objectStoreNames.contains('accounts')) {
        db.createObjectStore('accounts', { keyPath: 'id' });
      }

      // Budgets store
      if (!db.objectStoreNames.contains('budgets')) {
        const budgetStore = db.createObjectStore('budgets', { keyPath: 'id' });
        budgetStore.createIndex('by_category', 'category', { unique: false });
      }

      // Savings goals store
      if (!db.objectStoreNames.contains('savings_goals')) {
        db.createObjectStore('savings_goals', { keyPath: 'id' });
      }

      // Settings store
      if (!db.objectStoreNames.contains('settings')) {
        db.createObjectStore('settings', { keyPath: 'key' });
      }
    };

    request.onsuccess = (event) => {
      dbInstance = event.target.result;
      resolve(dbInstance);
    };

    request.onerror = (event) => {
      console.error('Failed to open database:', event.target.error);
      reject(event.target.error);
    };
  });
}

/**
 * Get the database instance, initializing if needed.
 * @returns {Promise<IDBDatabase>}
 */
async function getDB() {
  if (!dbInstance) await initDB();
  return dbInstance;
}

/**
 * Generate a unique ID.
 * @returns {string}
 */
function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).substring(2, 9);
}

// =====================
// Generic CRUD helpers
// =====================

/**
 * Add a record to a store.
 * @param {string} storeName
 * @param {Object} record
 * @returns {Promise<string>} The record ID
 */
async function addRecord(storeName, record) {
  const db = await getDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    if (!record.id) record.id = generateId();
    const request = store.add(record);
    request.onsuccess = () => resolve(record.id);
    request.onerror = () => reject(request.error);
  });
}

/**
 * Get a record by ID.
 * @param {string} storeName
 * @param {string} id
 * @returns {Promise<Object|undefined>}
 */
async function getRecord(storeName, id) {
  const db = await getDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const request = store.get(id);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/**
 * Get all records from a store.
 * @param {string} storeName
 * @returns {Promise<Object[]>}
 */
async function getAllRecords(storeName) {
  const db = await getDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const request = store.getAll();
    request.onsuccess = () => resolve(request.result || []);
    request.onerror = () => reject(request.error);
  });
}

/**
 * Update a record (merges with existing).
 * @param {string} storeName
 * @param {string} id
 * @param {Object} data - Fields to update
 * @returns {Promise<void>}
 */
async function updateRecord(storeName, id, data) {
  const db = await getDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    const getRequest = store.get(id);
    getRequest.onsuccess = () => {
      const existing = getRequest.result;
      if (!existing) {
        reject(new Error(`Record ${id} not found in ${storeName}`));
        return;
      }
      const updated = { ...existing, ...data, id };
      const putRequest = store.put(updated);
      putRequest.onsuccess = () => resolve();
      putRequest.onerror = () => reject(putRequest.error);
    };
    getRequest.onerror = () => reject(getRequest.error);
  });
}

/**
 * Delete a record by ID.
 * @param {string} storeName
 * @param {string} id
 * @returns {Promise<void>}
 */
async function deleteRecord(storeName, id) {
  const db = await getDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    const request = store.delete(id);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

/**
 * Clear all records from a store.
 * @param {string} storeName
 * @returns {Promise<void>}
 */
async function clearStore(storeName) {
  const db = await getDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    const request = store.clear();
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

/**
 * Get records from a store using an index.
 * @param {string} storeName
 * @param {string} indexName
 * @param {*} value
 * @returns {Promise<Object[]>}
 */
async function getByIndex(storeName, indexName, value) {
  const db = await getDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const index = store.index(indexName);
    const request = index.getAll(value);
    request.onsuccess = () => resolve(request.result || []);
    request.onerror = () => reject(request.error);
  });
}

/**
 * Get records from a store using an index with a key range.
 * @param {string} storeName
 * @param {string} indexName
 * @param {IDBKeyRange} range
 * @returns {Promise<Object[]>}
 */
async function getByRange(storeName, indexName, range) {
  const db = await getDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const index = store.index(indexName);
    const request = index.getAll(range);
    request.onsuccess = () => resolve(request.result || []);
    request.onerror = () => reject(request.error);
  });
}

// =====================
// TRANSACTIONS
// =====================

/**
 * Add a new transaction.
 * @param {Object} txn
 * @param {number} txn.amount - Transaction amount (always positive)
 * @param {'income'|'expense'} txn.type - Transaction type
 * @param {string} txn.category - Category key
 * @param {string} txn.description - Description/merchant name
 * @param {string} [txn.date] - ISO date string (defaults to now)
 * @param {string} [txn.accountId] - Linked account ID
 * @param {string} [txn.paymentMethod] - Payment method name
 * @param {boolean} [txn.recurring] - Is recurring
 * @param {string[]} [txn.tags] - Tags
 * @returns {Promise<string>} Transaction ID
 */
export async function addTransaction(txn) {
  const date = txn.date ? new Date(txn.date) : new Date();
  const record = {
    ...txn,
    id: txn.id || generateId(),
    date: date.toISOString(),
    month: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`,
    createdAt: new Date().toISOString(),
    amount: Math.abs(txn.amount),
    type: txn.type || 'expense',
    category: txn.category || 'other',
    description: txn.description || '',
    paymentMethod: txn.paymentMethod || 'cash',
    accountId: txn.accountId || null,
    recurring: txn.recurring || false,
    tags: txn.tags || [],
  };
  return addRecord('transactions', record);
}

/**
 * Get transactions with optional filters.
 * @param {Object} [filters]
 * @param {'income'|'expense'} [filters.type]
 * @param {string} [filters.category]
 * @param {string} [filters.accountId]
 * @param {Date} [filters.startDate]
 * @param {Date} [filters.endDate]
 * @param {string} [filters.search]
 * @param {number} [filters.limit]
 * @param {'asc'|'desc'} [filters.sort] - Sort by date
 * @returns {Promise<Object[]>}
 */
export async function getTransactions(filters = {}) {
  let transactions;

  if (filters.accountId) {
    transactions = await getByIndex('transactions', 'by_account', filters.accountId);
  } else if (filters.type) {
    transactions = await getByIndex('transactions', 'by_type', filters.type);
  } else if (filters.category) {
    transactions = await getByIndex('transactions', 'by_category', filters.category);
  } else {
    transactions = await getAllRecords('transactions');
  }

  // Apply additional filters
  if (filters.type && !filters.accountId) {
    // Already filtered by index
  } else if (filters.type) {
    transactions = transactions.filter(t => t.type === filters.type);
  }

  if (filters.category && !filters.type && !filters.accountId) {
    // Already filtered by index
  } else if (filters.category) {
    transactions = transactions.filter(t => t.category === filters.category);
  }

  if (filters.startDate) {
    const start = new Date(filters.startDate).toISOString();
    transactions = transactions.filter(t => t.date >= start);
  }

  if (filters.endDate) {
    const end = new Date(filters.endDate).toISOString();
    transactions = transactions.filter(t => t.date <= end);
  }

  if (filters.search) {
    const query = filters.search.toLowerCase();
    transactions = transactions.filter(t =>
      t.description.toLowerCase().includes(query) ||
      t.category.toLowerCase().includes(query) ||
      (t.paymentMethod && t.paymentMethod.toLowerCase().includes(query))
    );
  }

  // Sort by date (default: newest first)
  const sortDir = filters.sort === 'asc' ? 1 : -1;
  transactions.sort((a, b) => sortDir * (new Date(b.date) - new Date(a.date)));

  // Apply limit
  if (filters.limit) {
    transactions = transactions.slice(0, filters.limit);
  }

  return transactions;
}

/**
 * Get a single transaction by ID.
 * @param {string} id
 * @returns {Promise<Object|undefined>}
 */
export async function getTransaction(id) {
  return getRecord('transactions', id);
}

/**
 * Update a transaction.
 * @param {string} id
 * @param {Object} data
 * @returns {Promise<void>}
 */
export async function updateTransaction(id, data) {
  if (data.date) {
    const date = new Date(data.date);
    data.month = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
  }
  return updateRecord('transactions', id, data);
}

/**
 * Delete a transaction.
 * @param {string} id
 * @returns {Promise<void>}
 */
export async function deleteTransaction(id) {
  return deleteRecord('transactions', id);
}

/**
 * Get transactions for a specific date range.
 * @param {Date} startDate
 * @param {Date} endDate
 * @returns {Promise<Object[]>}
 */
export async function getTransactionsByDateRange(startDate, endDate) {
  return getTransactions({
    startDate,
    endDate,
  });
}

/**
 * Get total income and expenses for a date range.
 * @param {Date} [startDate]
 * @param {Date} [endDate]
 * @returns {Promise<{income: number, expenses: number, net: number}>}
 */
export async function getFinancialSummary(startDate, endDate) {
  const filters = {};
  if (startDate) filters.startDate = startDate;
  if (endDate) filters.endDate = endDate;

  const transactions = await getTransactions(filters);

  const income = transactions
    .filter(t => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0);

  const expenses = transactions
    .filter(t => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0);

  return {
    income,
    expenses,
    net: income - expenses,
  };
}

// =====================
// ACCOUNTS
// =====================

/**
 * Add a payment account.
 * @param {Object} account
 * @param {string} account.name - Display name
 * @param {'visa'|'instagram'|'vodafone'|'cash'} account.type - Account type
 * @param {number} [account.balance] - Current balance
 * @param {string} [account.maskedNumber] - Masked card/phone number
 * @param {string} [account.color] - Display color
 * @param {string} [account.icon] - Icon emoji
 * @returns {Promise<string>} Account ID
 */
export async function addAccount(account) {
  const record = {
    ...account,
    id: account.id || generateId(),
    balance: account.balance || 0,
    lastSync: new Date().toISOString(),
    createdAt: new Date().toISOString(),
    isConnected: true,
  };
  return addRecord('accounts', record);
}

/**
 * Get all accounts.
 * @returns {Promise<Object[]>}
 */
export async function getAccounts() {
  return getAllRecords('accounts');
}

/**
 * Get a single account by ID.
 * @param {string} id
 * @returns {Promise<Object|undefined>}
 */
export async function getAccount(id) {
  return getRecord('accounts', id);
}

/**
 * Update an account.
 * @param {string} id
 * @param {Object} data
 * @returns {Promise<void>}
 */
export async function updateAccount(id, data) {
  return updateRecord('accounts', id, data);
}

/**
 * Delete an account and all its transactions.
 * @param {string} id
 * @returns {Promise<void>}
 */
export async function deleteAccount(id) {
  // Delete associated transactions
  const transactions = await getByIndex('transactions', 'by_account', id);
  const db = await getDB();
  const tx = db.transaction('transactions', 'readwrite');
  const store = tx.objectStore('transactions');
  for (const txn of transactions) {
    store.delete(txn.id);
  }
  await new Promise((resolve, reject) => {
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });

  // Delete the account
  return deleteRecord('accounts', id);
}

/**
 * Get total balance across all accounts.
 * @returns {Promise<number>}
 */
export async function getTotalBalance() {
  const accounts = await getAccounts();
  return accounts.reduce((sum, acc) => sum + (acc.balance || 0), 0);
}

// =====================
// BUDGETS
// =====================

/**
 * Add a budget.
 * @param {Object} budget
 * @param {string} budget.category - Category key
 * @param {number} budget.limit - Spending limit amount
 * @param {'daily'|'weekly'|'monthly'} [budget.period] - Budget period
 * @param {number} [budget.alertThreshold] - Alert threshold (0-1, default 0.8)
 * @returns {Promise<string>}
 */
export async function addBudget(budget) {
  const record = {
    ...budget,
    id: budget.id || generateId(),
    period: budget.period || 'monthly',
    alertThreshold: budget.alertThreshold ?? 0.8,
    createdAt: new Date().toISOString(),
  };
  return addRecord('budgets', record);
}

/**
 * Get all budgets.
 * @returns {Promise<Object[]>}
 */
export async function getBudgets() {
  return getAllRecords('budgets');
}

/**
 * Get a single budget by ID.
 * @param {string} id
 * @returns {Promise<Object|undefined>}
 */
export async function getBudget(id) {
  return getRecord('budgets', id);
}

/**
 * Update a budget.
 * @param {string} id
 * @param {Object} data
 * @returns {Promise<void>}
 */
export async function updateBudget(id, data) {
  return updateRecord('budgets', id, data);
}

/**
 * Delete a budget.
 * @param {string} id
 * @returns {Promise<void>}
 */
export async function deleteBudget(id) {
  return deleteRecord('budgets', id);
}

/**
 * Get budget spending for the current period.
 * @param {Object} budget - Budget record
 * @returns {Promise<{spent: number, remaining: number, percentage: number}>}
 */
export async function getBudgetSpending(budget) {
  const now = new Date();
  let startDate, endDate;

  switch (budget.period) {
    case 'daily':
      startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      endDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);
      break;
    case 'weekly': {
      const day = now.getDay();
      const satOffset = day === 6 ? 0 : day + 1;
      startDate = new Date(now);
      startDate.setDate(now.getDate() - satOffset);
      startDate.setHours(0, 0, 0, 0);
      endDate = new Date(startDate);
      endDate.setDate(startDate.getDate() + 6);
      endDate.setHours(23, 59, 59, 999);
      break;
    }
    case 'monthly':
    default:
      startDate = new Date(now.getFullYear(), now.getMonth(), 1);
      endDate = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);
      break;
  }

  const transactions = await getTransactions({
    category: budget.category,
    type: 'expense',
    startDate,
    endDate,
  });

  const spent = transactions.reduce((sum, t) => sum + t.amount, 0);

  return {
    spent,
    remaining: Math.max(0, budget.limit - spent),
    percentage: budget.limit > 0 ? Math.min(1, spent / budget.limit) : 0,
  };
}

// =====================
// SAVINGS GOALS
// =====================

/**
 * Add a savings goal.
 * @param {Object} goal
 * @param {string} goal.name - Goal name
 * @param {number} goal.targetAmount - Target amount
 * @param {number} [goal.currentAmount] - Current saved amount
 * @param {string} [goal.deadline] - ISO date string
 * @param {string} [goal.icon] - Emoji icon
 * @param {string} [goal.color] - Display color
 * @returns {Promise<string>}
 */
export async function addSavingsGoal(goal) {
  const record = {
    ...goal,
    id: goal.id || generateId(),
    currentAmount: goal.currentAmount || 0,
    contributions: goal.contributions || [],
    icon: goal.icon || '🎯',
    color: goal.color || '#10B981',
    createdAt: new Date().toISOString(),
  };
  return addRecord('savings_goals', record);
}

/**
 * Get all savings goals.
 * @returns {Promise<Object[]>}
 */
export async function getSavingsGoals() {
  return getAllRecords('savings_goals');
}

/**
 * Get a single savings goal by ID.
 * @param {string} id
 * @returns {Promise<Object|undefined>}
 */
export async function getSavingsGoal(id) {
  return getRecord('savings_goals', id);
}

/**
 * Update a savings goal.
 * @param {string} id
 * @param {Object} data
 * @returns {Promise<void>}
 */
export async function updateSavingsGoal(id, data) {
  return updateRecord('savings_goals', id, data);
}

/**
 * Delete a savings goal.
 * @param {string} id
 * @returns {Promise<void>}
 */
export async function deleteSavingsGoal(id) {
  return deleteRecord('savings_goals', id);
}

/**
 * Add a contribution to a savings goal.
 * @param {string} goalId
 * @param {number} amount
 * @param {string} [source] - Source account name
 * @returns {Promise<void>}
 */
export async function addContribution(goalId, amount, source = 'manual') {
  const goal = await getSavingsGoal(goalId);
  if (!goal) throw new Error(`Savings goal ${goalId} not found`);

  const contribution = {
    id: generateId(),
    amount,
    source,
    date: new Date().toISOString(),
  };

  goal.contributions.push(contribution);
  goal.currentAmount = (goal.currentAmount || 0) + amount;

  await updateRecord('savings_goals', goalId, {
    currentAmount: goal.currentAmount,
    contributions: goal.contributions,
  });
}

// =====================
// SETTINGS
// =====================

/**
 * Get a setting value.
 * @param {string} key
 * @param {*} [defaultValue]
 * @returns {Promise<*>}
 */
export async function getSetting(key, defaultValue = null) {
  const record = await getRecord('settings', key);
  return record ? record.value : defaultValue;
}

/**
 * Set a setting value.
 * @param {string} key
 * @param {*} value
 * @returns {Promise<void>}
 */
export async function setSetting(key, value) {
  const db = await getDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('settings', 'readwrite');
    const store = tx.objectStore('settings');
    const request = store.put({ key, value });
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

/**
 * Get all settings as an object.
 * @returns {Promise<Object>}
 */
export async function getAllSettings() {
  const records = await getAllRecords('settings');
  const settings = {};
  records.forEach(r => { settings[r.key] = r.value; });
  return settings;
}

// =====================
// DATA MANAGEMENT
// =====================

/**
 * Export all data as JSON.
 * @returns {Promise<Object>}
 */
export async function exportAllData() {
  return {
    transactions: await getAllRecords('transactions'),
    accounts: await getAllRecords('accounts'),
    budgets: await getAllRecords('budgets'),
    savings_goals: await getAllRecords('savings_goals'),
    settings: await getAllRecords('settings'),
    exportDate: new Date().toISOString(),
    version: DB_VERSION,
  };
}

/**
 * Import data from JSON.
 * @param {Object} data
 * @returns {Promise<void>}
 */
export async function importData(data) {
  if (data.transactions) {
    for (const txn of data.transactions) {
      await addRecord('transactions', txn).catch(() => {});
    }
  }
  if (data.accounts) {
    for (const acc of data.accounts) {
      await addRecord('accounts', acc).catch(() => {});
    }
  }
  if (data.budgets) {
    for (const budget of data.budgets) {
      await addRecord('budgets', budget).catch(() => {});
    }
  }
  if (data.savings_goals) {
    for (const goal of data.savings_goals) {
      await addRecord('savings_goals', goal).catch(() => {});
    }
  }
  if (data.settings) {
    for (const setting of data.settings) {
      const db = await getDB();
      await new Promise((resolve, reject) => {
        const tx = db.transaction('settings', 'readwrite');
        tx.objectStore('settings').put(setting);
        tx.oncomplete = resolve;
        tx.onerror = () => reject(tx.error);
      });
    }
  }
}

/**
 * Clear all data from all stores.
 * @returns {Promise<void>}
 */
export async function clearAllData() {
  await clearStore('transactions');
  await clearStore('accounts');
  await clearStore('budgets');
  await clearStore('savings_goals');
  await clearStore('settings');
}

/**
 * Get database statistics.
 * @returns {Promise<Object>}
 */
export async function getStats() {
  const [transactions, accounts, budgets, goals] = await Promise.all([
    getAllRecords('transactions'),
    getAllRecords('accounts'),
    getAllRecords('budgets'),
    getAllRecords('savings_goals'),
  ]);

  return {
    transactionCount: transactions.length,
    accountCount: accounts.length,
    budgetCount: budgets.length,
    goalCount: goals.length,
    totalBalance: accounts.reduce((sum, a) => sum + (a.balance || 0), 0),
  };
}
