# EmuReady Public Integration API (mobile-compatible tRPC)

*Auto-generated on: 2026-12-13T15:08:18.181Z*

## Summary
- **Total Endpoints**: 123
- **Public Endpoints**: 69
- **Protected Endpoints**: 54
- **OpenAPI Version**: 3.0.0

## Base URL
`/api/mobile/trpc`

## Authentication
Protected endpoints require Bearer token authentication using Clerk JWT. Public integration requests can also include an issued API key in `x-api-key`.

## Interactive Documentation
- **Swagger UI**: [/docs/api/swagger](https://emuready.com/docs/api/swagger)
- **OpenAPI JSON**: [/api-docs/mobile-openapi.json](https://emuready.com/api-docs/mobile-openapi.json)

## Endpoints

### Public Endpoints (No Authentication Required)


#### 1. **validateToken**
- **Method**: GET
- **Path**: `/auth.validateToken`
- **Description**: Validate JWT token
- **Tags**: auth


#### 2. **getDeviceCompatibility**
- **Method**: GET
- **Path**: `/catalog.getDeviceCompatibility`
- **Description**: Get device compatibility scores by system Returns aggregated compatibility scores (0-100) for each system tested on a device. Scores are calculated from: - Performance ratings from authors - Community votes (Wilson score) - Developer verifications Results are cached for 15 minutes to reduce server load.
- **Tags**: catalog


#### 3. **get**
- **Method**: GET
- **Path**: `/cpus.get`
- **Description**: Get CPUs with search, filtering, and pagination.
- **Tags**: cpus


#### 4. **getById**
- **Method**: GET
- **Path**: `/cpus.getById`
- **Description**: Get CPU by ID.
- **Tags**: cpus


#### 5. **getByEmulator**
- **Method**: GET
- **Path**: `/customFieldDefinitions.getByEmulator`
- **Description**: Get custom field definitions by emulator (for mobile listing creation)
- **Tags**: customFieldDefinitions


#### 6. **get**
- **Method**: GET
- **Path**: `/deviceBrands.get`
- **Description**: Get device brands with search and sorting
- **Tags**: deviceBrands


#### 7. **getById**
- **Method**: GET
- **Path**: `/deviceBrands.getById`
- **Description**: Get device brand by ID
- **Tags**: deviceBrands


#### 8. **get**
- **Method**: GET
- **Path**: `/devices.get`
- **Description**: Get devices with optional search, brand filtering, and pagination
- **Tags**: devices


#### 9. **brands**
- **Method**: GET
- **Path**: `/devices.brands`
- **Description**: Get all device brands sorted alphabetically
- **Tags**: devices


#### 10. **socs**
- **Method**: GET
- **Path**: `/devices.socs`
- **Description**: Get SOCs (System on Chips)
- **Tags**: devices


#### 11. **byId**
- **Method**: GET
- **Path**: `/devices.byId`
- **Description**: Get device by ID
- **Tags**: devices


#### 12. **search**
- **Method**: GET
- **Path**: `/driverVersions.search`
- **Description**: Search graphics drivers by name or file, one page at a time
- **Tags**: driverVersions


#### 13. **get**
- **Method**: GET
- **Path**: `/emulators.get`
- **Description**: Get emulators with search and filtering
- **Tags**: emulators


#### 14. **byId**
- **Method**: GET
- **Path**: `/emulators.byId`
- **Description**: Get emulator by ID
- **Tags**: emulators


#### 15. **get**
- **Method**: GET
- **Path**: `/games.get`
- **Description**: Get games with search and filtering
- **Tags**: games


#### 16. **getPopularGames**
- **Method**: GET
- **Path**: `/games.getPopularGames`
- **Description**: Get popular games
- **Tags**: games


#### 17. **searchGames**
- **Method**: GET
- **Path**: `/games.searchGames`
- **Description**: Search games
- **Tags**: games


#### 18. **byId**
- **Method**: GET
- **Path**: `/games.byId`
- **Description**: Get game by ID
- **Tags**: games


#### 19. **findSwitchTitleId**
- **Method**: GET
- **Path**: `/games.findSwitchTitleId`
- **Description**: Find Nintendo Switch title IDs by game name (fuzzy search)
- **Tags**: games


#### 20. **getBestSwitchTitleId**
- **Method**: GET
- **Path**: `/games.getBestSwitchTitleId`
- **Description**: Get the best matching Nintendo Switch title ID for a game name
- **Tags**: games


#### 21. **getSwitchGamesStats**
- **Method**: GET
- **Path**: `/games.getSwitchGamesStats`
- **Description**: Get Nintendo Switch games cache statistics
- **Tags**: games


#### 22. **findThreeDsTitleId**
- **Method**: GET
- **Path**: `/games.findThreeDsTitleId`
- **Description**: Find Nintendo 3DS title IDs by game name (fuzzy search)
- **Tags**: games


#### 23. **getBestThreeDsTitleId**
- **Method**: GET
- **Path**: `/games.getBestThreeDsTitleId`
- **Description**: Get the best matching Nintendo 3DS title ID for a game name
- **Tags**: games


#### 24. **getThreeDsGamesStats**
- **Method**: GET
- **Path**: `/games.getThreeDsGamesStats`
- **Description**: Get Nintendo 3DS games cache statistics
- **Tags**: games


#### 25. **findSteamAppId**
- **Method**: GET
- **Path**: `/games.findSteamAppId`
- **Description**: Find Steam App IDs by game name (fuzzy search)
- **Tags**: games


#### 26. **getBestSteamAppId**
- **Method**: GET
- **Path**: `/games.getBestSteamAppId`
- **Description**: Get the best matching Steam App ID for a game name
- **Tags**: games


#### 27. **getSteamGamesStats**
- **Method**: GET
- **Path**: `/games.getSteamGamesStats`
- **Description**: Get Steam games cache statistics
- **Tags**: games


#### 28. **batchBySteamAppIds**
- **Method**: GET
- **Path**: `/games.batchBySteamAppIds`
- **Description**: Batch lookup games by Steam App IDs Optimized for large batches (up to 1000 Steam App IDs) Returns games with their listings filtered by emulator if specified Results cached for 15 minutes to optimize repeated queries
- **Tags**: games


#### 29. **stats**
- **Method**: GET
- **Path**: `/general.stats`
- **Description**: Get app statistics
- **Tags**: general


#### 30. **systems**
- **Method**: GET
- **Path**: `/general.systems`
- **Description**: Get all systems
- **Tags**: general


#### 31. **performanceScales**
- **Method**: GET
- **Path**: `/general.performanceScales`
- **Description**: Get performance scales
- **Tags**: general


#### 32. **searchSuggestions**
- **Method**: GET
- **Path**: `/general.searchSuggestions`
- **Description**: Get search suggestions
- **Tags**: general


#### 33. **trustLevels**
- **Method**: GET
- **Path**: `/general.trustLevels`
- **Description**: Get trust levels (for mobile trust system integration)
- **Tags**: general


#### 34. **get**
- **Method**: GET
- **Path**: `/gpus.get`
- **Description**: Get GPUs with search, filtering, and pagination.
- **Tags**: gpus


#### 35. **getById**
- **Method**: GET
- **Path**: `/gpus.getById`
- **Description**: Get GPU by ID.
- **Tags**: gpus


#### 36. **checkUserHasReports**
- **Method**: GET
- **Path**: `/listingReports.checkUserHasReports`
- **Description**: Check if a user has reports (for showing warnings)
- **Tags**: listingReports


#### 37. **driverVersions**
- **Method**: GET
- **Path**: `/listings.driverVersions`
- **Description**: Get every driver version at once. Use driverVersions.search instead; installed apps still need this one
- **Tags**: listings


#### 38. **get**
- **Method**: GET
- **Path**: `/listings.get`
- **Description**: Get listings with pagination and filtering
- **Tags**: listings


#### 39. **getListings**
- **Method**: GET
- **Path**: `/listings.getListings`
- **Description**: Use 'get' instead - kept for backwards compatibility with Eden
- **Tags**: listings


#### 40. **featured**
- **Method**: GET
- **Path**: `/listings.featured`
- **Description**: Get featured listings
- **Tags**: listings


#### 41. **byGame**
- **Method**: GET
- **Path**: `/listings.byGame`
- **Description**: Legacy: up to 100 full reports for a game. Kept for app 1.1.x (game screen and compatibility tool); remove once the minimum supported app version uses byGamePaged.
- **Tags**: listings


#### 42. **byGamePaged**
- **Method**: GET
- **Path**: `/listings.byGamePaged`
- **Description**: Get a page of a game's reports, newest first. Pass the returned nextCursor to read the next page.
- **Tags**: listings


#### 43. **byId**
- **Method**: GET
- **Path**: `/listings.byId`
- **Description**: Get listing by ID
- **Tags**: listings


#### 44. **comments**
- **Method**: GET
- **Path**: `/listings.comments`
- **Description**: Get listing comments
- **Tags**: listings


#### 45. **getEmulatorConfig**
- **Method**: GET
- **Path**: `/listings.getEmulatorConfig`
- **Description**: Get emulator configuration for a listing Returns the configuration file content that the mobile app can use to launch the game with the correct settings
- **Tags**: listings


#### 46. **byId**
- **Method**: GET
- **Path**: `/pcListings.byId`
- **Description**: Get a single PC listing by ID (mobile) Matches web visibility rules and returns materialized stats + userVote
- **Tags**: pcListings


#### 47. **get**
- **Method**: GET
- **Path**: `/pcListings.get`
- **Description**: Get approved PC reports, newest first, with optional filters.
- **Tags**: pcListings


#### 48. **byGamePaged**
- **Method**: GET
- **Path**: `/pcListings.byGamePaged`
- **Description**: Get a page of a game's PC reports, newest first. Pass the returned nextCursor to read the next page.
- **Tags**: pcListings


#### 49. **comments**
- **Method**: GET
- **Path**: `/pcListings.comments`
- **Description**: Get every visible comment of a PC report, oldest first, with parentId for nesting replies.
- **Tags**: pcListings


#### 50. **cpus**
- **Method**: GET
- **Path**: `/pcListings.cpus`
- **Description**: Get CPUs for PC compatibility report filters.
- **Tags**: pcListings


#### 51. **gpus**
- **Method**: GET
- **Path**: `/pcListings.gpus`
- **Description**: Get GPUs for PC compatibility report filters.
- **Tags**: pcListings


#### 52. **searchGameImages**
- **Method**: GET
- **Path**: `/rawg.searchGameImages`
- **Description**: Search for game images in RAWG database
- **Tags**: rawg


#### 53. **searchGames**
- **Method**: GET
- **Path**: `/rawg.searchGames`
- **Description**: Search for games in RAWG database
- **Tags**: rawg


#### 54. **getGameImages**
- **Method**: GET
- **Path**: `/rawg.getGameImages`
- **Description**: Get game images by ID
- **Tags**: rawg


#### 55. **getFollowers**
- **Method**: GET
- **Path**: `/social.getFollowers`
- **Description**: getFollowers - social
- **Tags**: social


#### 56. **getFollowing**
- **Method**: GET
- **Path**: `/social.getFollowing`
- **Description**: getFollowing - social
- **Tags**: social


#### 57. **isFollowing**
- **Method**: GET
- **Path**: `/social.isFollowing`
- **Description**: isFollowing - social
- **Tags**: social


#### 58. **getFollowCounts**
- **Method**: GET
- **Path**: `/social.getFollowCounts`
- **Description**: getFollowCounts - social
- **Tags**: social


#### 59. **getBulkFollowStatuses**
- **Method**: GET
- **Path**: `/social.getBulkFollowStatuses`
- **Description**: getBulkFollowStatuses - social
- **Tags**: social


#### 60. **getRelationshipStatus**
- **Method**: GET
- **Path**: `/social.getRelationshipStatus`
- **Description**: getRelationshipStatus - social
- **Tags**: social


#### 61. **get**
- **Method**: GET
- **Path**: `/socs.get`
- **Description**: Get SoCs with search, filtering, and pagination
- **Tags**: socs


#### 62. **getById**
- **Method**: GET
- **Path**: `/socs.getById`
- **Description**: Get SoC by ID
- **Tags**: socs


#### 63. **searchGameImages**
- **Method**: GET
- **Path**: `/tgdb.searchGameImages`
- **Description**: Search for game images in TGDB database
- **Tags**: tgdb


#### 64. **searchGames**
- **Method**: GET
- **Path**: `/tgdb.searchGames`
- **Description**: Search for games in TGDB database
- **Tags**: tgdb


#### 65. **getGameImageUrls**
- **Method**: GET
- **Path**: `/tgdb.getGameImageUrls`
- **Description**: Get game image URLs for a specific game
- **Tags**: tgdb


#### 66. **getGameImages**
- **Method**: GET
- **Path**: `/tgdb.getGameImages`
- **Description**: Get game images by game IDs
- **Tags**: tgdb


#### 67. **getPlatforms**
- **Method**: GET
- **Path**: `/tgdb.getPlatforms`
- **Description**: Get available platforms from TGDB
- **Tags**: tgdb


#### 68. **userInfo**
- **Method**: GET
- **Path**: `/trust.userInfo`
- **Description**: Get trust info for a specific user (public)
- **Tags**: trust


#### 69. **byId**
- **Method**: GET
- **Path**: `/users.byId`
- **Description**: Get user profile by ID (public user profiles)
- **Tags**: users



### Protected Endpoints (Authentication Required)


#### 1. **getSession**
- **Method**: GET
- **Path**: `/auth.getSession`
- **Description**: Get current user session info
- **Tags**: auth

- **Authentication**: Bearer token required

#### 2. **updateProfile**
- **Method**: POST
- **Path**: `/auth.updateProfile`
- **Description**: Update mobile profile
- **Tags**: auth
- **Request Body**: JSON object required
- **Content-Type**: application/json
- **Authentication**: Bearer token required

#### 3. **deleteAccount**
- **Method**: POST
- **Path**: `/auth.deleteAccount`
- **Description**: Delete account
- **Tags**: auth
- **Request Body**: JSON object required
- **Content-Type**: application/json
- **Authentication**: Bearer token required

#### 4. **isVerifiedDeveloper**
- **Method**: GET
- **Path**: `/developers.isVerifiedDeveloper`
- **Description**: Check if a user is a verified developer for an emulator
- **Tags**: developers

- **Authentication**: Bearer token required

#### 5. **create**
- **Method**: POST
- **Path**: `/listingReports.create`
- **Description**: create - listingReports
- **Tags**: listingReports

- **Authentication**: Bearer token required

#### 6. **byUser**
- **Method**: GET
- **Path**: `/listings.byUser`
- **Description**: Get user listings
- **Tags**: listings

- **Authentication**: Bearer token required

#### 7. **create**
- **Method**: POST
- **Path**: `/listings.create`
- **Description**: Create a new listing
- **Tags**: listings
- **Request Body**: JSON object required
- **Content-Type**: application/json
- **Authentication**: Bearer token required

#### 8. **update**
- **Method**: POST
- **Path**: `/listings.update`
- **Description**: Change the performance, notes and custom fields of a report. The game, device and emulator are fixed once a report exists; a request that contains them is refused.
- **Tags**: listings
- **Request Body**: JSON object required
- **Content-Type**: application/json
- **Authentication**: Bearer token required

#### 9. **delete**
- **Method**: POST
- **Path**: `/listings.delete`
- **Description**: Delete a listing
- **Tags**: listings
- **Request Body**: JSON object required
- **Content-Type**: application/json
- **Authentication**: Bearer token required

#### 10. **vote**
- **Method**: POST
- **Path**: `/listings.vote`
- **Description**: Vote on a listing
- **Tags**: listings
- **Request Body**: JSON object required
- **Content-Type**: application/json
- **Authentication**: Bearer token required

#### 11. **userVote**
- **Method**: GET
- **Path**: `/listings.userVote`
- **Description**: Get user's vote on a listing
- **Tags**: listings

- **Authentication**: Bearer token required

#### 12. **createComment**
- **Method**: POST
- **Path**: `/listings.createComment`
- **Description**: Create a comment
- **Tags**: listings
- **Request Body**: JSON object required
- **Content-Type**: application/json
- **Authentication**: Bearer token required

#### 13. **updateComment**
- **Method**: POST
- **Path**: `/listings.updateComment`
- **Description**: Update a comment
- **Tags**: listings
- **Request Body**: JSON object required
- **Content-Type**: application/json
- **Authentication**: Bearer token required

#### 14. **deleteComment**
- **Method**: POST
- **Path**: `/listings.deleteComment`
- **Description**: Delete a comment
- **Tags**: listings
- **Request Body**: JSON object required
- **Content-Type**: application/json
- **Authentication**: Bearer token required

#### 15. **voteComment**
- **Method**: POST
- **Path**: `/listings.voteComment`
- **Description**: Vote on a comment
- **Tags**: listings
- **Request Body**: JSON object required
- **Content-Type**: application/json
- **Authentication**: Bearer token required

#### 16. **getUserCommentVotes**
- **Method**: GET
- **Path**: `/listings.getUserCommentVotes`
- **Description**: Get user votes for multiple comments
- **Tags**: listings

- **Authentication**: Bearer token required

#### 17. **reportComment**
- **Method**: POST
- **Path**: `/listings.reportComment`
- **Description**: Report a comment
- **Tags**: listings
- **Request Body**: JSON object required
- **Content-Type**: application/json
- **Authentication**: Bearer token required

#### 18. **get**
- **Method**: GET
- **Path**: `/notifications.get`
- **Description**: Get notifications with pagination
- **Tags**: notifications

- **Authentication**: Bearer token required

#### 19. **unreadCount**
- **Method**: GET
- **Path**: `/notifications.unreadCount`
- **Description**: Get unread notification count
- **Tags**: notifications

- **Authentication**: Bearer token required

#### 20. **markAsRead**
- **Method**: POST
- **Path**: `/notifications.markAsRead`
- **Description**: Mark notification as read
- **Tags**: notifications
- **Request Body**: JSON object required
- **Content-Type**: application/json
- **Authentication**: Bearer token required

#### 21. **markAllAsRead**
- **Method**: POST
- **Path**: `/notifications.markAllAsRead`
- **Description**: Mark all notifications as read
- **Tags**: notifications

- **Authentication**: Bearer token required

#### 22. **create**
- **Method**: POST
- **Path**: `/pcListingReports.create`
- **Description**: create - pcListingReports
- **Tags**: pcListingReports
- **Request Body**: JSON object required
- **Content-Type**: application/json
- **Authentication**: Bearer token required

#### 23. **vote**
- **Method**: POST
- **Path**: `/pcListings.vote`
- **Description**: Vote on a PC report. Repeating the current vote removes it.
- **Tags**: pcListings
- **Request Body**: JSON object required
- **Content-Type**: application/json
- **Authentication**: Bearer token required

#### 24. **createComment**
- **Method**: POST
- **Path**: `/pcListings.createComment`
- **Description**: createComment - pcListings
- **Tags**: pcListings
- **Request Body**: JSON object required
- **Content-Type**: application/json
- **Authentication**: Bearer token required

#### 25. **updateComment**
- **Method**: POST
- **Path**: `/pcListings.updateComment`
- **Description**: updateComment - pcListings
- **Tags**: pcListings
- **Request Body**: JSON object required
- **Content-Type**: application/json
- **Authentication**: Bearer token required

#### 26. **deleteComment**
- **Method**: POST
- **Path**: `/pcListings.deleteComment`
- **Description**: deleteComment - pcListings
- **Tags**: pcListings
- **Request Body**: JSON object required
- **Content-Type**: application/json
- **Authentication**: Bearer token required

#### 27. **voteComment**
- **Method**: POST
- **Path**: `/pcListings.voteComment`
- **Description**: Vote on a PC report comment. Repeating the current vote, or voting null, removes it.
- **Tags**: pcListings
- **Request Body**: JSON object required
- **Content-Type**: application/json
- **Authentication**: Bearer token required

#### 28. **create**
- **Method**: POST
- **Path**: `/pcListings.create`
- **Description**: Create a new PC listing
- **Tags**: pcListings
- **Request Body**: JSON object required
- **Content-Type**: application/json
- **Authentication**: Bearer token required

#### 29. **update**
- **Method**: POST
- **Path**: `/pcListings.update`
- **Description**: Change the performance, memory, operating system, notes and custom fields of a PC report. The game, CPU, GPU and emulator are fixed once a report exists; a request that contains them is refused.
- **Tags**: pcListings
- **Request Body**: JSON object required
- **Content-Type**: application/json
- **Authentication**: Bearer token required

#### 30. **get**
- **Method**: GET
- **Path**: `/pcPresets.get`
- **Description**: Get current user's PC presets
- **Tags**: pcPresets

- **Authentication**: Bearer token required

#### 31. **create**
- **Method**: POST
- **Path**: `/pcPresets.create`
- **Description**: Create a new PC preset
- **Tags**: pcPresets
- **Request Body**: JSON object required
- **Content-Type**: application/json
- **Authentication**: Bearer token required

#### 32. **update**
- **Method**: POST
- **Path**: `/pcPresets.update`
- **Description**: Update an existing PC preset
- **Tags**: pcPresets
- **Request Body**: JSON object required
- **Content-Type**: application/json
- **Authentication**: Bearer token required

#### 33. **delete**
- **Method**: POST
- **Path**: `/pcPresets.delete`
- **Description**: Delete a PC preset
- **Tags**: pcPresets
- **Request Body**: JSON object required
- **Content-Type**: application/json
- **Authentication**: Bearer token required

#### 34. **get**
- **Method**: GET
- **Path**: `/preferences.get`
- **Description**: get - preferences
- **Tags**: preferences

- **Authentication**: Bearer token required

#### 35. **update**
- **Method**: POST
- **Path**: `/preferences.update`
- **Description**: update - preferences
- **Tags**: preferences
- **Request Body**: JSON object required
- **Content-Type**: application/json
- **Authentication**: Bearer token required

#### 36. **addDevice**
- **Method**: POST
- **Path**: `/preferences.addDevice`
- **Description**: addDevice - preferences
- **Tags**: preferences
- **Request Body**: JSON object required
- **Content-Type**: application/json
- **Authentication**: Bearer token required

#### 37. **removeDevice**
- **Method**: POST
- **Path**: `/preferences.removeDevice`
- **Description**: removeDevice - preferences
- **Tags**: preferences
- **Request Body**: JSON object required
- **Content-Type**: application/json
- **Authentication**: Bearer token required

#### 38. **bulkUpdateDevices**
- **Method**: POST
- **Path**: `/preferences.bulkUpdateDevices`
- **Description**: bulkUpdateDevices - preferences
- **Tags**: preferences
- **Request Body**: JSON object required
- **Content-Type**: application/json
- **Authentication**: Bearer token required

#### 39. **bulkUpdateSocs**
- **Method**: POST
- **Path**: `/preferences.bulkUpdateSocs`
- **Description**: bulkUpdateSocs - preferences
- **Tags**: preferences
- **Request Body**: JSON object required
- **Content-Type**: application/json
- **Authentication**: Bearer token required

#### 40. **currentProfile**
- **Method**: GET
- **Path**: `/preferences.currentProfile`
- **Description**: currentProfile - preferences
- **Tags**: preferences

- **Authentication**: Bearer token required

#### 41. **profile**
- **Method**: GET
- **Path**: `/preferences.profile`
- **Description**: profile - preferences
- **Tags**: preferences

- **Authentication**: Bearer token required

#### 42. **updateProfile**
- **Method**: POST
- **Path**: `/preferences.updateProfile`
- **Description**: updateProfile - preferences
- **Tags**: preferences
- **Request Body**: JSON object required
- **Content-Type**: application/json
- **Authentication**: Bearer token required

#### 43. **follow**
- **Method**: POST
- **Path**: `/social.follow`
- **Description**: follow - social
- **Tags**: social

- **Authentication**: Bearer token required

#### 44. **unfollow**
- **Method**: POST
- **Path**: `/social.unfollow`
- **Description**: unfollow - social
- **Tags**: social

- **Authentication**: Bearer token required

#### 45. **removeFollower**
- **Method**: POST
- **Path**: `/social.removeFollower`
- **Description**: removeFollower - social
- **Tags**: social

- **Authentication**: Bearer token required

#### 46. **sendFriendRequest**
- **Method**: POST
- **Path**: `/social.sendFriendRequest`
- **Description**: sendFriendRequest - social
- **Tags**: social

- **Authentication**: Bearer token required

#### 47. **respondFriendRequest**
- **Method**: POST
- **Path**: `/social.respondFriendRequest`
- **Description**: respondFriendRequest - social
- **Tags**: social

- **Authentication**: Bearer token required

#### 48. **getFriendRequests**
- **Method**: GET
- **Path**: `/social.getFriendRequests`
- **Description**: getFriendRequests - social
- **Tags**: social

- **Authentication**: Bearer token required

#### 49. **getFriends**
- **Method**: GET
- **Path**: `/social.getFriends`
- **Description**: getFriends - social
- **Tags**: social

- **Authentication**: Bearer token required

#### 50. **blockUser**
- **Method**: POST
- **Path**: `/social.blockUser`
- **Description**: blockUser - social
- **Tags**: social

- **Authentication**: Bearer token required

#### 51. **unblockUser**
- **Method**: POST
- **Path**: `/social.unblockUser`
- **Description**: unblockUser - social
- **Tags**: social

- **Authentication**: Bearer token required

#### 52. **getBlockedUsers**
- **Method**: GET
- **Path**: `/social.getBlockedUsers`
- **Description**: getBlockedUsers - social
- **Tags**: social

- **Authentication**: Bearer token required

#### 53. **getActivityFeed**
- **Method**: GET
- **Path**: `/social.getActivityFeed`
- **Description**: getActivityFeed - social
- **Tags**: social

- **Authentication**: Bearer token required

#### 54. **myInfo**
- **Method**: GET
- **Path**: `/trust.myInfo`
- **Description**: Get current user's trust score and level
- **Tags**: trust

- **Authentication**: Bearer token required


## Error Handling

All endpoints return consistent error responses:

```json
{
  "error": {
    "json": {
      "message": "Error description",
      "code": -32600,
      "data": {
        "code": "TRPC_ERROR_CODE",
        "httpStatus": 400
      }
    }
  }
}
```

Common error codes:
- `UNAUTHORIZED`: Missing or invalid authentication
- `FORBIDDEN`: User lacks permission
- `NOT_FOUND`: Resource not found
- `BAD_REQUEST`: Invalid input parameters
- `INTERNAL_SERVER_ERROR`: Server error

---
*This documentation is automatically generated from tRPC procedures and OpenAPI specifications.*
