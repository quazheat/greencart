export const state = {
  currentUser: null,
  currentPage: 1,
  pageSize: Number(localStorage.getItem('pageSize') || 10),
  searchTerm: '',
  sortField: null,
  sortDirection: 'asc',
  allProductsCache: null,
  allProductsMeta: null,
};
