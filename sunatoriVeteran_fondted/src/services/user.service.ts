import axios from '../utils/axios';

class UserService {
    async toggleBan(userId: number, banned: boolean) {
        try {
            const { data } = await axios.put(`/api/admin/users/${userId}/ban`, null, {
                params: { banned }
            });
            return data;
        } catch (error: any) {
            console.error('Error toggling ban status:', error);
            throw new Error(error.response?.data?.error || 'Помилка при зміні статусу блокування');
        }
    }
}

export const userService = new UserService();
