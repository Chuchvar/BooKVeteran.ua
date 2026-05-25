import { IChangeUserData, IUser } from '../types/user.type'
import axios from '../utils/axios'

class AuthService {

    async signup(user: any) {
        try {
            // Тепер запит піде на твій комп'ютер через глобальний axios
            const { data } = await axios.post<any>(
                '/api/auth/signup',
                user
            )
            return data
        } catch (error: any) {
            console.error('Signup error:', error.response?.data || error.message)
            throw error
        }
    }

	async signupComplete(verificationCode: string) {
		try {
			const { data } = await axios.post(
				'/api/auth/signup/complete',
				{ verification_code: verificationCode }
			)

			if (data.token) {
				window.localStorage.setItem('jwt', data.token)
			}

			console.log(data)
			return data
		} catch (error: any) {
			console.error(
				'Signup complete error:',
				error.response?.data || error.message
			)
			throw error
		}
	}

	async login(formData: IUser) {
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
		} catch (error: any) {
			console.log(error)
			throw new Error(error.response.data.error)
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
