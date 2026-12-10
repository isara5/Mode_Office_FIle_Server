/**
 * routes/asset.routes.js
 */

const router = require("express").Router();
const { authenticate, adminOnly } = require("../middleware/auth.middleware");
const upload = require("../config/multer");
const {
  getDashboardData,
  createAsset,
  updateAsset,
  deleteAsset,
} = require("../controllers/asset.controller");
const {
  listSurveys,
  createSurvey,
  getSurvey,
  submitSurvey,
} = require("../controllers/asset-survey.controller");

// Only admins can access these routes (as requested)
router.use(authenticate, adminOnly);

router.get("/", getDashboardData);
router.get("/surveys", listSurveys);
router.post("/surveys", createSurvey);
router.get("/surveys/:surveyId", getSurvey);
router.post("/surveys/:surveyId/submit", submitSurvey);
router.post("/", upload.single("image"), createAsset);
router.put("/:id", upload.none(), updateAsset);
router.delete("/:id", deleteAsset);

module.exports = router;
