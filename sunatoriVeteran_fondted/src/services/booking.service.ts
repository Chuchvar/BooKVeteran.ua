import axios from '../utils/axios';

class BookingService {
    async createBooking(formData: FormData) {
        try {
            const { data } = await axios.post('/api/bookings', formData, {
                headers: {
                    'Content-Type': 'multipart/form-data',
                },
            });
            return data;
        } catch (error: any) {
            console.error('Error creating booking:', error);
            throw new Error(error.response?.data?.error || 'Помилка при створенні заявки');
        }
    }

    async getUserBookings() {
        try {
            const { data } = await axios.get('/api/user/bookings');
            return data;
        } catch (error: any) {
            console.error('Error fetching bookings:', error);
            throw error;
        }
    }

    async getAllBookings() {
        try {
            const { data } = await axios.get('/api/bookings/all');
            return data;
        } catch (error: any) {
            console.error('Error fetching all bookings:', error);
            throw error;
        }
    }

    async updateBookingStatus(id: number, status: string, reason?: string) {
        try {
            const { data } = await axios.put(`/api/bookings/${id}/status`, null, {
                params: { status, reason }
            });
            return data;
        } catch (error: any) {
            console.error('Error updating booking status:', error);
            throw new Error(error.response?.data?.error || 'Помилка при оновленні статусу');
        }
    }

    async payBooking(id: number) {
        try {
            const { data } = await axios.put(`/api/bookings/${id}/pay`);
            return data;
        } catch (error: any) {
            console.error('Error paying booking:', error);
            throw new Error(error.response?.data?.error || 'Помилка при оплаті');
        }
    }
}

export const bookingService = new BookingService();
