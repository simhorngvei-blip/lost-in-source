package com.tripproof.app

import android.app.Application
import com.google.firebase.FirebaseApp

class TripProofApplication : Application() {
    override fun onCreate() {
        super.onCreate()
        FirebaseApp.initializeApp(this)?.let { app -> AppAttestation.install(app) }
    }
}
