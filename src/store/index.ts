import { configureStore, combineReducers } from "@reduxjs/toolkit";
import { persistStore, persistReducer } from "redux-persist";
import storage from "redux-persist/lib/storage";

import authReducer from "./auth/authSlice";
import startMatchReducer from "./startMatch/startMatchSlice";
import scoringReducer from "./scoring/scoringSlice";
import sportReducer from "./sport/sportSlice";

import { baseApi } from "./api/baseApi";
import {
  sanitizeDevToolsAction,
  sanitizeDevToolsState,
} from "./sanitizeDevToolsAction";

const rootReducer = combineReducers({
  auth: authReducer,
  startMatch: startMatchReducer,
  scoring: scoringReducer,
  sport: sportReducer,
  [baseApi.reducerPath]: baseApi.reducer,
});

const persistConfig = {
  key: "root",
  storage,

  // Persist only these slices
  whitelist: ["startMatch"],
};

const persistedReducer = persistReducer(persistConfig, rootReducer);

export const store = configureStore({
  reducer: persistedReducer,
  devTools: {
    actionSanitizer: sanitizeDevToolsAction,
    stateSanitizer: sanitizeDevToolsState,
  },

  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: false,
    }).concat(baseApi.middleware),
});

export const persistor = persistStore(store);

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
