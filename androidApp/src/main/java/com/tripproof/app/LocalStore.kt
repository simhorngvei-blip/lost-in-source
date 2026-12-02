package com.tripproof.app

import android.content.Context
import androidx.room.*
import kotlinx.coroutines.flow.Flow

@Entity(tableName = "trip_snapshots")
data class TripSnapshot(@PrimaryKey val id: String, val title: String, val planJson: String, val version: Int, val savedAt: Long)
@Dao interface TripDao {
    @Query("SELECT * FROM trip_snapshots ORDER BY savedAt DESC LIMIT 1") fun latest(): Flow<TripSnapshot?>
    @Insert(onConflict = OnConflictStrategy.REPLACE) suspend fun save(snapshot: TripSnapshot)
}
@Database(entities = [TripSnapshot::class], version = 1, exportSchema = false)
abstract class TripDatabase : RoomDatabase() {
    abstract fun trips(): TripDao
    companion object {
        fun open(context: Context): TripDatabase = Room.databaseBuilder(context, TripDatabase::class.java, "trip-pack-${com.tripproof.core.AccountScope.folder(localAccountId())}.db").build()
    }
}
