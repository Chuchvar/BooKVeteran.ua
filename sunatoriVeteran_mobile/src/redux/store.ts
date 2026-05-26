import { configureStore } from '@reduxjs/toolkit'
import globalSlice from './slices/globalSlice'
import authReducer from './slices/authSlice'

export const store = configureStore({
	reducer: {
		global: globalSlice,
		auth: authReducer,
	},
})
export type RootState = ReturnType<typeof store.getState>
export type AppDispatch = typeof store.dispatch
