package com.tripproof.app

import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import org.junit.Rule
import org.junit.Test

class PreviewUiTest {
    @get:Rule val compose = createAndroidComposeRule<MainActivity>()
    @Test fun sampleCanBeOpenedAndDownloadedWithoutFirebase() {
        compose.waitForIdle()
        if (compose.onAllNodesWithText("Open local sample").fetchSemanticsNodes().isNotEmpty()) {
            compose.onNodeWithText("Open local sample").performClick()
        }
        compose.waitUntil(10000) { compose.onAllNodesWithText("Meet at KLCC").fetchSemanticsNodes().isNotEmpty() }
        compose.waitUntil(10000) { compose.onAllNodes(hasText("Download itinerary") and isEnabled()).fetchSemanticsNodes().isNotEmpty() }
        compose.onNodeWithText("Download itinerary").performScrollTo().performClick()
        compose.waitUntil(10000) { compose.onAllNodesWithText("Itinerary downloaded. Available after restart and without internet.").fetchSemanticsNodes().isNotEmpty() }
    }
}
