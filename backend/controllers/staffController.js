const staffModel = require("../models/staffModel");

// Create staff member
const createStaff = async (req, res) => {
    try {
        const { staff_name, role } = req.body;

        const newStaff = await staffModel.createStaff(
            staff_name,
            role
        );

        res.status(201).json({
            message: "Staff member created successfully",
            staff: newStaff
        });

    } catch (error) {
        console.error(error.message);

        res.status(500).json({
            message: "Error creating staff member"
        });
    }
};

// Get all staff members
const getAllStaff = async (req, res) => {
    try {
        const staff = req.query.role?.toLowerCase() === "doctor"
            ? await staffModel.getDoctorStaff()
            : await staffModel.getAllStaff();

        res.status(200).json(staff);

    } catch (error) {
        console.error(error.message);

        res.status(500).json({
            message: "Error retrieving staff members"
        });
    }
};

// Get staff member by ID
const getStaffById = async (req, res) => {
    try {
        const staff = await staffModel.getStaffById(req.params.id);

        if (!staff) {
            return res.status(404).json({
                message: "Staff member not found"
            });
        }

        res.status(200).json(staff);

    } catch (error) {
        console.error(error.message);

        res.status(500).json({
            message: "Error retrieving staff member"
        });
    }
};

// Update staff member
const updateStaff = async (req, res) => {
    try {
        const { staff_name, role } = req.body;

        const updatedStaff = await staffModel.updateStaff(
            req.params.id,
            staff_name,
            role
        );

        if (!updatedStaff) {
            return res.status(404).json({
                message: "Staff member not found"
            });
        }

        res.status(200).json({
            message: "Staff member updated successfully",
            staff: updatedStaff
        });

    } catch (error) {
        console.error(error.message);

        res.status(500).json({
            message: "Error updating staff member"
        });
    }
};

// Delete staff member
const deleteStaff = async (req, res) => {
    try {
        const deletedStaff = await staffModel.deleteStaff(req.params.id);

        if (!deletedStaff) {
            return res.status(404).json({
                message: "Staff member not found"
            });
        }

        res.status(200).json({
            message: "Staff member deleted successfully"
        });

    } catch (error) {
        console.error(error.message);

        res.status(500).json({
            message: "Error deleting staff member"
        });
    }
};

module.exports = {
    createStaff,
    getAllStaff,
    getStaffById,
    updateStaff,
    deleteStaff
};