import { create } from 'zustand';
import { Complaint, ComplaintFormData } from '../types';
import client from '../api/client';

interface ComplaintStore {
  complaints: Complaint[];
  isLoading: boolean;
  fetchComplaints: (filters?: Record<string, string>) => Promise<void>;
  getComplaintById: (id: string) => Complaint | undefined;
  submitComplaint: (data: ComplaintFormData, studentId: string, studentName: string, enrollment: string) => Promise<Complaint>;
  updateStatus: (id: string, status: Complaint['status'], remarks: string, staffName: string) => Promise<void>;
  assignStaff: (complaintId: string, staffId: string, staffName: string, staffEmail: string) => Promise<void>;
}

export const useComplaintStore = create<ComplaintStore>((set, get) => ({
  complaints: [],
  isLoading: false,

  fetchComplaints: async () => {
    set({ isLoading: true });
    try {
      const response = await client.get('/complaints');
      set({ complaints: response.data.data, isLoading: false });
    } catch (err) {
      console.error('Failed to fetch complaints', err);
      set({ isLoading: false });
    }
  },

  getComplaintById: (id) => get().complaints.find((c) => c.id === id),

  submitComplaint: async (data, studentId, studentName, enrollment) => {
    try {
      const response = await client.post('/complaints', {
        title: data.title,
        description: data.description,
        categoryId: data.categoryId,
        priority: data.priority,
        building: data.building,
        floor: data.floor,
        roomNumber: data.roomNumber,
        locationNotes: data.locationNotes,
      });

      const newComplaint = response.data.data;
      set((state) => ({ complaints: [newComplaint, ...state.complaints] }));
      return newComplaint;
    } catch (err: any) {
      console.error('Failed to submit complaint', err);
      throw new Error(err.response?.data?.error || 'Failed to submit complaint');
    }
  },

  updateStatus: async (id, status, remarks, staffName) => {
    try {
      const response = await client.put(`/complaints/${id}/status`, {
        status,
        remarks,
      });

      const updatedComplaint = response.data.data;
      set((state) => ({
        complaints: state.complaints.map((c) =>
          c.id === id ? updatedComplaint : c
        ),
      }));
    } catch (err) {
      console.error('Failed to update status', err);
      throw err;
    }
  },

  assignStaff: async (complaintId, staffId, staffName, staffEmail) => {
    try {
      const response = await client.put(`/complaints/${complaintId}/assign`, {
        staffId,
      });

      const updatedComplaint = response.data.data;
      set((state) => ({
        complaints: state.complaints.map((c) =>
          c.id === complaintId ? updatedComplaint : c
        ),
      }));
    } catch (err) {
      console.error('Failed to assign staff', err);
      throw err;
    }
  },
}));
