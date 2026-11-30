const express = require("express");
const router = express.Router();

const staffController = require("../controllers/staffController");
const {
    authenticateToken,
    authorizeRoles
} = require("../middleware/authMiddleware");

router.use(authenticateToken);

// Create staff member
router.post("/", authorizeRoles("administrator"), staffController.createStaff);

// Doctors may retrieve the filtered doctor list used for consultation attribution.
router.get("/", (req, res, next) => {
    const role = String(req.user.role || "").toLowerCase();
    const doctorFilter = String(req.query.role || "").toLowerCase() === "doctor";

    if (role === "administrator" || (role === "doctor" && doctorFilter)) {
        return next();
    }

    return res.status(403).json({
        message: "You are not authorised to perform this action."
    });
}, staffController.getAllStaff);

// Get staff member by ID
router.get("/:id", authorizeRoles("administrator"), staffController.getStaffById);

// Update staff member
router.put("/:id", authorizeRoles("administrator"), staffController.updateStaff);

// Delete staff member
router.delete("/:id", authorizeRoles("administrator"), staffController.deleteStaff);

module.exports = router;