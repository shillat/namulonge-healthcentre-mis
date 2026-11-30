const jwt = require("jsonwebtoken");

// Verify authentication token
const authenticateToken = (req, res, next) => {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({
            message: "Access denied. Please log in."
        });
    }

    const token = authHeader.split(" ")[1];

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        req.user = decoded;

        next();

    } catch (error) {
        return res.status(401).json({
            message: "Invalid or expired login session."
        });
    }
};


// Check user role
const authorizeRoles = (...allowedRoles) => {
    return (req, res, next) => {

        const userRole = String(req.user.role).toLowerCase();

        const permittedRoles = allowedRoles.map(role =>
            role.toLowerCase()
        );

        if (!permittedRoles.includes(userRole)) {
            return res.status(403).json({
                message: "You are not authorised to perform this action."
            });
        }

        next();
    };
};

module.exports = {
    authenticateToken,
    authorizeRoles
};