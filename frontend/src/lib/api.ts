const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const getAuthHeaders = () => {
  const token = localStorage.getItem('token');
  return {
    'Content-Type': 'application/json',
    ...(token && { Authorization: `Bearer ${token}` }),
  };
};

const handleResponse = async (res: Response) => {
  if (!res.ok) {
    const error = await res.json().catch(() => ({ message: 'An error occurred' }));
    throw new Error(error.message);
  }
  return res.json();
};

export const api = {
  // Auth
  register: async (email: string, password: string, fullName: string) => {
    const res = await fetch(`${API_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, fullName }),
    });
    return handleResponse(res);
  },

  login: async (email: string, password: string) => {
    const res = await fetch(`${API_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    return handleResponse(res);
  },

  getProfile: async () => {
    const res = await fetch(`${API_URL}/auth/profile`, {
      headers: getAuthHeaders(),
    });
    return handleResponse(res);
  },

  updateProfile: async (updates: any) => {
    const res = await fetch(`${API_URL}/auth/profile`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(updates),
    });
    return handleResponse(res);
  },

  // Land Parcels
  getLandParcels: async () => {
    const res = await fetch(`${API_URL}/land-parcels`, {
      headers: getAuthHeaders(),
    });
    return handleResponse(res);
  },

  createLandParcel: async (data: any) => {
    const res = await fetch(`${API_URL}/land-parcels`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },

  updateLandParcel: async (id: string, data: any) => {
    const res = await fetch(`${API_URL}/land-parcels/${id}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },

  deleteLandParcel: async (id: string) => {
    const res = await fetch(`${API_URL}/land-parcels/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    return handleResponse(res);
  },

  // Crops
  getCrops: async () => {
    const res = await fetch(`${API_URL}/crops`, {
      headers: getAuthHeaders(),
    });
    return handleResponse(res);
  },

  createCrop: async (data: any) => {
    const res = await fetch(`${API_URL}/crops`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },

  updateCrop: async (id: string, data: any) => {
    const res = await fetch(`${API_URL}/crops/${id}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },

  deleteCrop: async (id: string) => {
    const res = await fetch(`${API_URL}/crops/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    return handleResponse(res);
  },

  // Inventory
  getInventory: async () => {
    const res = await fetch(`${API_URL}/inventory`, {
      headers: getAuthHeaders(),
    });
    return handleResponse(res);
  },

  createInventoryItem: async (data: any) => {
    const res = await fetch(`${API_URL}/inventory`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },

  updateInventoryItem: async (id: string, data: any) => {
    const res = await fetch(`${API_URL}/inventory/${id}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },

  deleteInventoryItem: async (id: string) => {
    const res = await fetch(`${API_URL}/inventory/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    return handleResponse(res);
  },

  // Tools & Equipment
  getTools: async () => {
    const res = await fetch(`${API_URL}/tools`, {
      headers: getAuthHeaders(),
    });
    return handleResponse(res);
  },

  createTool: async (data: any) => {
    const res = await fetch(`${API_URL}/tools`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },

  updateTool: async (id: string, data: any) => {
    const res = await fetch(`${API_URL}/tools/${id}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },

  deleteTool: async (id: string) => {
    const res = await fetch(`${API_URL}/tools/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    return handleResponse(res);
  },

  // Financial Records
  getFinancialRecords: async () => {
    const res = await fetch(`${API_URL}/financial`, {
      headers: getAuthHeaders(),
    });
    return handleResponse(res);
  },

  createFinancialRecord: async (data: any) => {
    const res = await fetch(`${API_URL}/financial`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },

  updateFinancialRecord: async (id: string, data: any) => {
    const res = await fetch(`${API_URL}/financial/${id}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },

  deleteFinancialRecord: async (id: string) => {
    const res = await fetch(`${API_URL}/financial/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    return handleResponse(res);
  },

  // Notifications
  getNotifications: async () => {
    const res = await fetch(`${API_URL}/notifications`, {
      headers: getAuthHeaders(),
    });
    return handleResponse(res);
  },

  markNotificationAsRead: async (id: string) => {
    const res = await fetch(`${API_URL}/notifications/${id}/read`, {
      method: 'PUT',
      headers: getAuthHeaders(),
    });
    return handleResponse(res);
  },

  deleteNotification: async (id: string) => {
    const res = await fetch(`${API_URL}/notifications/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    return handleResponse(res);
  },

  // Farmer Groups
  getMyGroups: async () => {
    const res = await fetch(`${API_URL}/groups`, {
      headers: getAuthHeaders(),
    });
    return handleResponse(res);
  },

  discoverGroups: async (search = '') => {
    const query = search ? `?search=${encodeURIComponent(search)}` : '';
    const res = await fetch(`${API_URL}/groups/discover${query}`, {
      headers: getAuthHeaders(),
    });
    return handleResponse(res);
  },

  createGroup: async (data: { name: string; description?: string }) => {
    const res = await fetch(`${API_URL}/groups`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },

  getGroup: async (id: string) => {
    const res = await fetch(`${API_URL}/groups/${id}`, {
      headers: getAuthHeaders(),
    });
    return handleResponse(res);
  },

  requestToJoinGroup: async (id: string) => {
    const res = await fetch(`${API_URL}/groups/${id}/join`, {
      method: 'POST',
      headers: getAuthHeaders(),
    });
    return handleResponse(res);
  },

  cancelJoinRequest: async (id: string) => {
    const res = await fetch(`${API_URL}/groups/${id}/join`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    return handleResponse(res);
  },

  getJoinRequests: async (id: string) => {
    const res = await fetch(`${API_URL}/groups/${id}/requests`, {
      headers: getAuthHeaders(),
    });
    return handleResponse(res);
  },

  approveJoinRequest: async (groupId: string, userId: string) => {
    const res = await fetch(`${API_URL}/groups/${groupId}/requests/${userId}/approve`, {
      method: 'POST',
      headers: getAuthHeaders(),
    });
    return handleResponse(res);
  },

  rejectJoinRequest: async (groupId: string, userId: string) => {
    const res = await fetch(`${API_URL}/groups/${groupId}/requests/${userId}/reject`, {
      method: 'POST',
      headers: getAuthHeaders(),
    });
    return handleResponse(res);
  },

  leaveGroup: async (id: string) => {
    const res = await fetch(`${API_URL}/groups/${id}/leave`, {
      method: 'POST',
      headers: getAuthHeaders(),
    });
    return handleResponse(res);
  },

  deleteGroup: async (id: string) => {
    const res = await fetch(`${API_URL}/groups/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    return handleResponse(res);
  },

  getGroupMessages: async (id: string, after?: string) => {
    const query = after ? `?after=${encodeURIComponent(after)}` : '';
    const res = await fetch(`${API_URL}/groups/${id}/messages${query}`, {
      headers: getAuthHeaders(),
    });
    return handleResponse(res);
  },

  sendGroupMessage: async (id: string, content: string, type: 'message' | 'idea' | 'goal' = 'message') => {
    const res = await fetch(`${API_URL}/groups/${id}/messages`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ content, type }),
    });
    return handleResponse(res);
  },

  deleteGroupMessage: async (groupId: string, messageId: string) => {
    const res = await fetch(`${API_URL}/groups/${groupId}/messages/${messageId}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    return handleResponse(res);
  },
};
