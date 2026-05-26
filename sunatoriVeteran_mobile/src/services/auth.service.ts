import { IChangeUserData, IUser } from '../types/user.type'
import axios from '../utils/axios'
import AsyncStorage from '@react-native-async-storage/async-storage'

class AuthService {

    async signup(user: unknown) {
        try {
            // Тепер запит піде на твій комп'ютер через глобальний axios
            const { data } = await axios.post<any>(
                '/api/auth/signup',
                user
            )
            return data
        } catch (error: unknown) {
            const err = error as { response?: { data?: unknown }, message?: string };
            console.error('Signup error:', err.response?.data || err.message)
            throw error
        }
    }

	async signupComplete(email: string, verificationCode: string) {
		try {
			const { data } = await axios.post(
				'/api/auth/signup/complete',
				{ email, verification_code: verificationCode }
			)

			if (data.token) {
				await AsyncStorage.setItem('jwt', data.token)
			}

			console.log(data)
			return data
		} catch (error: unknown) {
			const err = error as { response?: { data?: unknown }, message?: string };
			console.error(
				'Signup complete error:',
				err.response?.data || err.message
			)
			throw error
		}
	}

	async login(formData: Pick<IUser, 'email' | 'password'>) {
		const { data } = await axios.post<IUser>(
			'/api/auth/login',
			formData
		)
		return data
	}

	async googleLogin(credential: string) {
		const { data } = await axios.post<any>(
			'/api/auth/google',
			{ credential }
		)
		return data
	}

	async editUserData(formData: IChangeUserData) {
		try {
			const { data } = await axios.put('/api/user', formData)
			return data
		} catch (error: unknown) {
			console.log(error)
			const err = error as { response?: { data?: { error?: string } } };
			throw new Error(err.response?.data?.error || "Error")
		}
	}

	async getMe() {
		try {
			const { data } = await axios.get(`/auth/me`)
			return data
		} catch (error) {
			console.error('Error fetching user data:', error)
			throw error
		}
	}

	async getUserData() {
		try {
			const { data } = await axios.get(`/api/auth/check`)
			return data
		} catch (error) {
			console.error('Error fetching user data:', error)
			throw error
		}
	}

	async logout() {
		// Оскільки токени JWT зберігаються локально, нам не потрібно робити запит на бекенд
		return true;
	}
}

export const authService = new AuthService()
